import { generateMealPlan, mealPlanInput, mealPlanTimeoutMs } from './meal-plan.mjs';

const apiKey = process.env.MONGUSTO_API_KEY?.trim();
if (!apiKey) {
  console.error('Set MONGUSTO_API_KEY in the PowerShell session that runs this check.');
  process.exit(1);
}

const request = mealPlanInput({
  locale: 'fr',
  mealsPerDay: 4,
  targets: { calories: 2000, protein: 150, carbs: 215, fat: 60 },
});

let status;
let shape;
const startedAt = performance.now();
const duration = () => `${((performance.now() - startedAt) / 1000).toFixed(2)} s`;
console.log(`Calling the live Worker (local limit: ${mealPlanTimeoutMs / 1000} s).`);
try {
  const result = await generateMealPlan(request, apiKey, async (url, options) => {
    const response = await fetch(url, options);
    status = response.status;
    const ray = response.headers.get('cf-ray');
    console.log(`HTTP ${status} received after ${duration()}${ray ? ` (CF-Ray: ${ray})` : ''}.`);
    if (!response.ok) return response;
    const payload = await response.clone().json();
    const plan = payload?.meal_plan ?? payload?.plan ?? payload?.data ?? payload;
    const day = (Array.isArray(plan) ? plan : plan?.days)?.[0];
    const meal = day?.meals?.[0];
    const keys = value => value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : [];
    shape = { response: keys(payload), plan: keys(plan), day: keys(day), meal: keys(meal), recipe: keys(meal?.recipe) };
    return response;
  });
  if (result.status !== 200) {
    const { error, detail } = result.body;
    const reason = error === 'upstream_local_timeout' ? 'local deadline expired' : error;
    throw new Error(detail ? `${reason} (${detail})` : reason);
  }
  console.log(`HTTP ${status}: ${result.body.days.length} days validated in ${duration()}.`);
} catch (error) {
  console.error(`MonGusto check failed after ${duration()} (${status ? `HTTP ${status}` : 'no HTTP response'}): ${error.message}.`);
  if (shape) console.error('Response field names:', JSON.stringify(shape));
  process.exitCode = 1;
}
