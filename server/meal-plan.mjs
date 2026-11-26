const endpoint = 'https://mongusto-api.benjaminpaul00.workers.dev/api/meal-plan';
export const mealPlanTimeoutMs = 12_000;
const numeric = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const label = (value, limit = 200) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
const close = (actual, target) => Math.abs(actual - target) <= target * 0.05 + 1e-8;
const keys = ['calories', 'protein', 'carbs', 'fat'];

export function mealPlanInput(input) {
  if (!input || !['en', 'fr', 'es-419'].includes(input.locale) ||
    !Number.isInteger(input.mealsPerDay) || !numeric(input.mealsPerDay, 3, 6)) return;
  const { calories, protein, carbs, fat } = input.targets ?? {};
  if (!numeric(calories, 1600, 6000) || !numeric(protein, 1, 1500) ||
    !numeric(carbs, 1, 1500) || !numeric(fat, 1, 667) || !close(4 * protein + 4 * carbs + 9 * fat, calories)) return;
  return { daily_calories: calories, protein_g: protein, carbohydrates_g: carbs, fat_g: fat,
    meals_per_day: input.mealsPerDay, language: input.locale };
}

function nutrients(value) {
  const source = value?.nutrition ?? value?.nutrients ?? value;
  const result = {
    calories: source?.calories ?? source?.daily_calories ?? source?.kcal,
    protein: source?.protein_g ?? source?.protein,
    carbs: source?.carbohydrates_g ?? source?.carbs_g ?? source?.carbs,
    fat: source?.fat_g ?? source?.fat,
  };
  if (!keys.every(key => numeric(result[key], 0, 10000))) throw new Error('meal plan nutrition');
  return result;
}

function ingredients(items, max) {
  if (!Array.isArray(items) || !items.length || items.length > max) throw new Error('meal plan ingredients');
  return items.map(item => {
    const name = item?.name ?? item?.ingredient;
    const grams = item?.grams ?? item?.quantity_g ?? item?.total_grams;
    if (!label(name) || !numeric(grams, Number.MIN_VALUE, 100000)) throw new Error('meal plan ingredient');
    return { name: name.trim(), grams };
  });
}

export function normalizeMealPlan(response, request) {
  if (response?.ok === false || response?.success === false) throw new Error('meal plan provider');
  const plan = response?.meal_plan ?? response?.plan ?? response?.data ?? response;
  const days = Array.isArray(plan) ? plan : plan?.days;
  const target = nutrients(request);
  if (!Array.isArray(days) || days.length !== 7) throw new Error('meal plan week');
  return {
    days: days.map(day => {
      if (!Array.isArray(day?.meals) || day.meals.length !== request.meals_per_day) throw new Error('meal plan day');
      const meals = day.meals.map(item => {
        const recipe = item?.recipe ?? item;
        const name = recipe?.name ?? recipe?.title;
        const steps = recipe?.instructions ?? recipe?.preparation;
        const instructions = typeof steps === 'string' ? [steps] : steps;
        if (!label(name) || !Array.isArray(instructions) || !instructions.length || instructions.length > 40 ||
          !instructions.every(step => label(step, 4000))) throw new Error('meal plan recipe');
        return { name: name.trim(), nutrition: nutrients(item?.nutrition ?? item?.nutrients ?? recipe),
          ingredients: ingredients(recipe.ingredients, 80), instructions };
      });
      const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
      for (const meal of meals) for (const key of keys) totals[key] += meal.nutrition[key];
      if (!keys.every(key => close(totals[key], target[key]))) throw new Error('meal plan tolerance');
      return { meals, totals };
    }),
  };
}

export async function generateMealPlan(request, apiKey, fetcher = fetch) {
  const startedAt = performance.now();
  const signal = AbortSignal.timeout(mealPlanTimeoutMs);
  let upstreamStatus;
  let ray;
  const timing = () => ({ elapsedMs: Math.round(performance.now() - startedAt), upstreamStatus, ray });
  try {
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(request),
      // Cloudflare Workers supports manual redirects. Non-2xx handling below rejects them.
      redirect: 'manual',
      signal,
    });
    upstreamStatus = response.status;
    ray = response.headers.get('cf-ray') ?? undefined;
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return { status: response.status === 429 ? 429 : 502,
        body: { error: response.status === 429 ? 'rate' : 'upstream_http', ...timing() } };
    }
    const data = await response.json();
    try {
      return { status: 200, body: normalizeMealPlan(data, request), timing: timing() };
    } catch (error) {
      return { status: 502, body: { error: 'upstream_schema', detail: error.message, ...timing() } };
    }
  } catch {
    const error = signal.aborted ? 'upstream_local_timeout' : upstreamStatus ? 'upstream_schema' : 'upstream_network';
    return { status: signal.aborted ? 504 : 502, body: { error, ...timing() } };
  }
}
