import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../backend/mongusto/worker.js';
import { mealPlanInput, normalizeMealPlan } from '../server/meal-plan.mjs';

const env = { API_KEY: 'local-worker-test' };
const endpoint = 'https://worker.test/api/meal-plan';
const profiles = [
  [1600, 125, 140, 60],
  [1800, 120, 195, 60],
  [2000, 150, 215, 60],
  [2200, 160, 255, 60],
  [2500, 160, 285, 80],
  [2800, 180, 340, 80],
  [3200, 185, 390, 100],
  [2000, 70, 250, 80],
];

function post(data, authorization = `Bearer ${env.API_KEY}`) {
  return worker.fetch(new Request(endpoint, {
    method: 'POST',
    headers: { Authorization: authorization, 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(data),
  }), env);
}

test('V2.3 generates compatible seven-day plans across profiles, meal counts, and locales', async t => {
  const durations = [];
  const distinctCounts = [];
  for (const [calories, protein, carbs, fat] of profiles) {
    for (const mealsPerDay of [3, 4, 5, 6]) {
      for (const locale of ['fr', 'en', 'es-419']) {
        const request = mealPlanInput({ locale, mealsPerDay, targets: { calories, protein, carbs, fat } });
        const started = performance.now();
        const response = await post(request);
        durations.push(performance.now() - started);
        const result = await response.json();
        assert.equal(response.status, 200, JSON.stringify({ request, result }));
        assert.equal(result.version, '2.3');
        assert.equal(result.nutrition_estimated, true);
        const plan = normalizeMealPlan(result, request);
        assert.equal(plan.days.length, 7);
        const signatures = new Set();
        const recipeKeys = new Set();
        const grocery = new Map();
        for (const day of result.plan.days) {
          assert.equal(day.meals.length, mealsPerDay);
          assert.ok(day.within_target);
          const distinct = day.meals.map(meal => meal.ingredients.map(item => item.id).sort().join(','));
          assert.equal(new Set(distinct).size, mealsPerDay);
          distinct.forEach(key => recipeKeys.add(key));
          signatures.add([...distinct].sort().join('|'));
          for (const meal of day.meals) {
            assert.ok(meal.instructions.length > 80);
            assert.ok(meal.ingredients.reduce((sum, item) => sum + item.grams, 0) <= (meal.type === 'snack' ? 475 : 1000));
            if (meal.type === 'snack') {
              assert.ok(day.meals.filter(item => item.type !== 'snack').every(main => main.calories > meal.calories));
            }
            for (const item of meal.ingredients) {
              assert.ok(Number.isInteger(item.grams) && item.grams > 0 && item.grams <= 350);
              grocery.set(item.id, (grocery.get(item.id) ?? 0) + item.grams);
            }
          }
        }
        assert.equal(signatures.size, 7);
        assert.ok(recipeKeys.size >= 10);
        distinctCounts.push(recipeKeys.size);
        assert.deepEqual(new Map(result.grocery_list.map(item => [item.id, item.grams])), grocery);
      }
    }
  }
  durations.sort((a, b) => a - b);
  t.diagnostic(`${durations.length} local generations: p95 ${durations[Math.ceil(durations.length * 0.95) - 1].toFixed(1)} ms, max ${durations.at(-1).toFixed(1)} ms; ${Math.min(...distinctCounts)}–${Math.max(...distinctCounts)} distinct recipes per week.`);
});

test('V2.3 preserves authentication, legacy Spanish, and errors for infeasible targets', async () => {
  const request = { daily_calories: 2000, protein_g: 150, carbohydrates_g: 215, fat_g: 60, language: 'es' };
  assert.equal((await post(request, 'Bearer wrong')).status, 401);
  assert.equal((await post({ ...request, language: 'it' })).status, 400);
  assert.equal((await worker.fetch(new Request(endpoint), env)).status, 405);
  assert.equal((await post(request)).status, 200);
  const impossible = await post({ daily_calories: 2000, protein_g: 1, carbohydrates_g: 274, fat_g: 100 });
  assert.equal(impossible.status, 422);
  assert.equal((await impossible.json()).error, 'MACRO_TARGET_NOT_REACHED');
});
