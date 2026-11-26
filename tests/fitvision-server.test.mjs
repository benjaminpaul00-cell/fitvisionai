import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createFitVisionHandler } from '../server/fitvision-handler.mjs';
import { generateMealPlan, normalizeMealPlan } from '../server/meal-plan.mjs';
import { foodPhotoBytes } from '../server/food-vision.mjs';
import mongusto from '../backend/mongusto/worker.js';

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export%20class%20DurableObject%20%7B%20constructor(ctx)%20%7B%20this.ctx%20%3D%20ctx%3B%20%7D%20%7D', shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { FitVisionQuota } = await import('../server/cloudflare-worker.mjs');
hook.deregister();

const origin = 'https://app.example.test';
const env = { ENVIRONMENT: 'production', FIREBASE_API_KEY: 'firebase-fixture', MONGUSTO_API_KEY: 'meal-fixture', ALLOWED_WEB_ORIGINS: origin };
const openLimits = { preAuth: () => true, user: () => true, provider: () => true };
const planInput = { locale: 'es-419', mealsPerDay: 4, targets: { calories: 2000, protein: 150, carbs: 215, fat: 60 } };

function post(path, body, headers = {}) {
  return new Request('https://fitvision.example.test' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer firebase.id.token', ...headers },
    body: JSON.stringify(body),
  });
}

test('opt-in vision strips metadata from a single JPEG scan and rejects other inputs', () => {
  const segments = [255, 224, 0, 5, 1, 2, 3, 255, 254, 0, 3, 4];
  const scan = [255, 192, 0, 3, 5, 255, 218, 0, 3, 6, 7, 255, 0, 8, 255, 217];
  const image = Buffer.from([255, 216, ...segments, ...scan]).toString('base64');
  assert.equal(foodPhotoBytes({ image }), undefined);
  assert.deepEqual(foodPhotoBytes({ image, consent: true }), [255, 216, ...scan]);
  assert.equal(foodPhotoBytes({ image: '/9j/A', consent: true }), undefined);
  const unsupported = Buffer.from([255, 216, ...scan.slice(0, -2), ...segments, 255, 217]).toString('base64');
  assert.equal(foodPhotoBytes({ image: unsupported, consent: true }), undefined);
});

test('authenticated FitVision catalog forwards only search parameters and a service credential', async () => {
  const calls = [];
  const handle = createFitVisionHandler({ env: { ...env, MONGUSTO_NUTRITION_TOKEN: 'service-fixture', MONGUSTO_NUTRITION: {
    fetch: async request => {
      calls.push(new URL(request.url));
      assert.equal(request.headers.get('Authorization'), 'Bearer service-fixture');
      return Response.json({ products: [] });
    },
  } }, limits: openLimits, fetcher: async () => Response.json({ users: [{ localId: 'test-uid' }] }) });
  assert.equal((await handle(post('/catalog', { query: 'banane', locale: 'fr' }, { Authorization: '' }))).status, 401);
  assert.equal((await handle(post('/catalog', { query: 'banane', locale: 'fr' }))).status, 200);
  assert.equal((await handle(post('/catalog', { query: '3017620422003', barcode: true, locale: 'es-419' }))).status, 200);
  assert.deepEqual(calls.map(url => url.pathname + url.search), ['/v1/foods/search?locale=fr&q=banane', '/v1/barcodes/3017620422003?locale=es-419']);
});

test('conversation requires authentication, consent, activation and quota before model invocation', async () => {
  const path = '/conversation';
  const payload = { locale: 'fr', consent: true, messages: [{ role: 'user', content: 'Combien de séances ?' }], context: { goal: 'strength', email: 'private@example.test' } };
  let calls = 0;
  const ai = { run: async (model, args) => {
    calls += 1;
    assert.match(model, /llama/);
    assert.equal(args.max_tokens, 300);
    assert.ok(!JSON.stringify(args).includes('private@example.test'));
    assert.match(args.messages[0].content, /French/);
    return { response: 'Réponse de test du transport' };
  } };
  const setup = (config, provider = () => true) => createFitVisionHandler({ env: { ...env, AI: ai, ...config }, limits: { ...openLimits, provider },
    fetcher: async () => Response.json({ users: [{ localId: 'test-uid' }] }) });
  assert.equal((await setup({})(post(path, payload))).status, 503);
  const enabled = { FITVISION_CONVERSATION_ENABLED: 'true' };
  assert.equal((await setup(enabled)(post(path, payload, { Authorization: '' }))).status, 401);
  assert.equal((await setup(enabled)(post(path, { ...payload, consent: false }))).status, 400);
  assert.equal((await setup(enabled, () => false)(post(path, payload))).status, 429);
  assert.equal(calls, 0);
  const result = await setup(enabled)(post(path, payload));
  assert.equal(result.status, 200);
  assert.equal(calls, 1);
});

test('fetch handler protects routes, supports browser preflight, and reports minimal health', async () => {
  const noNetwork = () => { throw new Error('unexpected network'); };
  const handle = createFitVisionHandler({ env, limits: openLimits, runPlan: noNetwork, fetcher: noNetwork });
  const health = await handle(new Request('https://fitvision.example.test/health'));
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  assert.equal(health.headers.get('Cache-Control'), 'no-store');
  const unhealthy = createFitVisionHandler({ env: { ENVIRONMENT: 'production' }, limits: openLimits, runPlan: noNetwork, fetcher: noNetwork });
  assert.equal((await unhealthy(new Request('https://fitvision.example.test/health'))).status, 503);
  const preflight = value => handle(new Request('https://fitvision.example.test/meal-plan', {
    method: 'OPTIONS', headers: { Origin: value, 'Access-Control-Request-Method': 'POST' },
  }));
  const response = await preflight(origin);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await preflight('https://other.example.test')).status, 403);
  assert.equal((await handle(post('/meal-plan', planInput, { Authorization: '' }))).status, 401);
  assert.equal((await handle(post('/meal-plan', planInput, { 'Content-Length': '5000' }))).status, 413);
});

test('Firebase-authenticated route uses the real local V2.3 handler independently of Gemini', async () => {
  let mealCalls = 0;
  const fetcher = async (url, options) => {
    const host = new URL(url).hostname;
    if (host === 'identitytoolkit.googleapis.com') {
      assert.equal(JSON.parse(options.body).idToken, 'firebase.id.token');
      return Response.json({ users: [{ localId: 'test-uid' }] });
    }
    assert.equal(host, 'mongusto-api.benjaminpaul00.workers.dev');
    assert.equal(options.headers.Authorization, 'Bearer meal-fixture');
    assert.equal(JSON.parse(options.body).language, 'es-419');
    mealCalls++;
    return mongusto.fetch(new Request(url, options), { API_KEY: env.MONGUSTO_API_KEY });
  };
  const runPlan = (uid, input, key, upstream) => {
    assert.equal(uid, 'test-uid');
    return generateMealPlan(input, key, upstream);
  };
  const handle = createFitVisionHandler({ env, limits: openLimits, runPlan, fetcher });
  const response = await handle(post('/meal-plan', planInput, { Origin: origin }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
  assert.match(response.headers.get('Server-Timing'), /meal-plan/);
  const result = await response.json();
  assert.deepEqual(Object.keys(result), ['days']);
  assert.equal(normalizeMealPlan(result, {
    daily_calories: 2000, protein_g: 150, carbohydrates_g: 215, fat_g: 60, meals_per_day: 4,
  }).days.length, 7);
  assert.equal((await handle(post('/food', { locale: 'en', text: 'Oats' }))).status, 503);
  assert.equal((await handle(post('/coach', { locale: 'en', text: 'Water' }))).status, 503);
  assert.deepEqual(await (await handle(post('/catalog', { locale: 'en', query: 'Oats' }))).json(), { products: [] });
  assert.equal(mealCalls, 1);

  const limited = createFitVisionHandler({ env, limits: { ...openLimits, user: () => false }, runPlan, fetcher });
  assert.equal((await limited(post('/meal-plan', planInput))).status, 429);
  assert.equal(mealCalls, 1);
});

test('optional providers preserve food analysis, coach classification and USDA response contracts', async () => {
  const observed = [];
  const fetcher = async (url, options) => {
    const host = new URL(url).hostname;
    const input = JSON.parse(options.body);
    if (host === 'identitytoolkit.googleapis.com') return Response.json({ users: [{ localId: 'demo' }] });
    observed.push(host);
    assert.equal(options.redirect, 'manual');
    if (host === 'generativelanguage.googleapis.com') {
      assert.equal(options.headers['x-goog-api-key'], 'gemini-fixture');
      const schema = input.generationConfig.responseJsonSchema;
      const answer = schema.properties.items ? { items: [{ name: 'Oats', grams: 100 }] } : { topic: 'hydrationHabits' };
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });
    }
    assert.equal(host, 'api.nal.usda.gov');
    return Response.json({ foods: [{ fdcId: 1, description: 'Oats', foodNutrients: [
      { nutrientId: 1008, unitName: 'kcal', value: 100 },
      { nutrientId: 1003, unitName: 'g', value: 4 },
      { nutrientId: 1005, unitName: 'g', value: 18 },
      { nutrientId: 1004, unitName: 'g', value: 1 },
    ] }] });
  };
  const handle = createFitVisionHandler({
    env: { ...env, GEMINI_API_KEY: 'gemini-fixture', GEMINI_MODEL: 'model-fixture', FDC_API_KEY: 'usda-fixture' },
    limits: openLimits, runPlan: () => assert.fail('unexpected plan'), fetcher,
  });
  assert.deepEqual(await (await handle(post('/food', { locale: 'en', text: 'Oats' }))).json(), { items: [{ name: 'Oats', grams: 100 }] });
  assert.deepEqual(await (await handle(post('/coach', { locale: 'en', text: 'Water' }))).json(), { topic: 'hydrationHabits' });
  assert.deepEqual(await (await handle(post('/catalog', { locale: 'en', query: 'Oats' }))).json(), { products: [
    { id: '1', name: 'Oats', source: 'fdc', per100: { calories: 100, protein: 4, carbs: 18, fat: 1 } },
  ] });
  assert.equal((await handle(post('/food', { locale: 'en', text: 'Oats', image: 'invalid' }))).status, 400);
  assert.equal(observed.length, 3);
});

test('SQLite quotas are atomic, durable across object recreation, and guard overlapping generations', () => {
  const db = new DatabaseSync(':memory:');
  const storage = {
    sql: {
      exec(query, ...params) {
        const rows = db.prepare(query).all(...params);
        return { toArray: () => rows };
      },
    },
    transactionSync(fn) {
      db.exec('BEGIN');
      try { const result = fn(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
  try {
    const first = new FitVisionQuota({ storage }, {});
    const rule = (id, bucket, max) => ({ id, bucket, max });
    assert.equal(first.take([rule('day', 1, 2), rule('month', 1, 1)]), true);
    assert.equal(first.take([rule('day', 1, 2), rule('month', 1, 1)]), false);
    const second = new FitVisionQuota({ storage }, {});
    assert.equal(second.take([rule('day', 1, 2)]), true);
    assert.equal(second.take([rule('day', 1, 2)]), false);
    assert.equal(second.take([rule('day', 2, 2)]), true);
    const lease = first.acquireGeneration();
    assert.ok(lease);
    assert.equal(second.acquireGeneration(), null);
    second.releaseGeneration('invalid-lease');
    assert.equal(second.acquireGeneration(), null);
    first.releaseGeneration(lease);
    assert.ok(second.acquireGeneration());
  } finally {
    db.close();
  }
});
