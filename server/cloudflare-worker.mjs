import { DurableObject } from 'cloudflare:workers';
import { createFitVisionHandler } from './fitvision-handler.mjs';
import { generateMealPlan } from './meal-plan.mjs';

const minute = 60_000;
const day = 86_400_000;
const routeLimits = {
  '/meal-plan': { minute: 3, dailyUser: 20, dailyGlobal: 1000, monthlyGlobal: 10000 },
  '/food': { minute: 4, dailyUser: 25, dailyGlobal: 400, monthlyGlobal: 4000 },
  '/coach': { minute: 6, dailyUser: 30, dailyGlobal: 600, monthlyGlobal: 6000 },
  '/conversation': { minute: 3, dailyUser: 12, dailyGlobal: 200, monthlyGlobal: 3000 },
  '/catalog': { minute: 12, dailyUser: 100, dailyGlobal: 2000, monthlyGlobal: 20000 },
};

export class FitVisionQuota extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS counters (id TEXT PRIMARY KEY, bucket INTEGER NOT NULL, hits INTEGER NOT NULL)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS generation (id INTEGER PRIMARY KEY CHECK (id = 1), token TEXT NOT NULL, expires INTEGER NOT NULL)');
  }

  take(rules) {
    const storage = this.ctx.storage;
    return storage.transactionSync(() => {
      const increments = rules.map(({ id, bucket, max }) => {
        const entry = storage.sql.exec('SELECT bucket, hits FROM counters WHERE id = ?', id).toArray()[0];
        return { id, bucket, max, hits: entry?.bucket === bucket ? entry.hits + 1 : 1 };
      });
      if (increments.some(entry => entry.hits > entry.max)) return false;
      for (const { id, bucket, hits } of increments) {
        storage.sql.exec('INSERT INTO counters VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET bucket = excluded.bucket, hits = excluded.hits',
          id, bucket, hits);
      }
      return true;
    });
  }

  acquireGeneration() {
    const storage = this.ctx.storage;
    return storage.transactionSync(() => {
      const now = Date.now();
      const active = storage.sql.exec('SELECT expires FROM generation WHERE id = 1').toArray()[0];
      if (active?.expires > now) return null;
      const token = crypto.randomUUID();
      storage.sql.exec('INSERT OR REPLACE INTO generation VALUES (1, ?, ?)', token, now + 30_000);
      return token;
    });
  }

  releaseGeneration(token) {
    this.ctx.storage.sql.exec('DELETE FROM generation WHERE id = 1 AND token = ?', token);
  }
}

export default {
  async fetch(request, env) {
    const quota = name => env.QUOTA.getByName(name);
    const account = uid => quota('user:' + uid);
    const window = (id, ms, max, now) => ({ id, bucket: Math.floor(now / ms), max });
    function takeUser(uid) {
      return account(uid).take([window('all:minute', minute, 20, Date.now())]);
    }
    async function takeProvider(uid, path) {
      const rule = routeLimits[path];
      const now = Date.now();
      const date = new Date(now);
      if (!await account(uid).take([
        window(path + ':minute', minute, rule.minute, now),
        window(path + ':day', day, rule.dailyUser, now),
      ])) return false;
      return quota('budget:' + path).take([
        window('day', day, rule.dailyGlobal, now),
        { id: 'month', bucket: date.getUTCFullYear() * 12 + date.getUTCMonth(), max: rule.monthlyGlobal },
      ]);
    }
    const handle = createFitVisionHandler({
      env,
      limits: {
        preAuth: async ip => (await env.IP_RATE_LIMIT.limit({ key: ip })).success,
        user: takeUser,
        provider: takeProvider,
      },
      async runPlan(uid, input, key, fetcher) {
        const lease = await account(uid).acquireGeneration();
        if (!lease) return { status: 409, body: { error: 'in_progress' } };
        try {
          if (!await takeProvider(uid, '/meal-plan')) return { status: 429, body: { error: 'rate' } };
          return await generateMealPlan(input, key, fetcher);
        } finally {
          await account(uid).releaseGeneration(lease);
        }
      },
    });
    return handle(request, { ip: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
  },
};
