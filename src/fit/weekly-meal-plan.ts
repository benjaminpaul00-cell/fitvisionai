import { energy, hasDeclaredFoodAllergy, safety, value, type Journal, type Language, type Nutrients } from './model';

export const mealCounts = [3, 4, 5, 6] as const;
export type MealCount = (typeof mealCounts)[number];
type Ingredient = { name: string; grams: number };
type MealRecipe = { name: string; nutrition: Nutrients; ingredients: Ingredient[]; instructions: string[] };
export type WeeklyPlan = { days: { meals: MealRecipe[]; totals: Nutrients }[] };
export type WeeklyPlanRequest = { locale: Language; mealsPerDay: MealCount; targets: Pick<Nutrients, 'calories' | 'protein' | 'carbs' | 'fat'> };
export type SavedWeeklyPlan = { request: WeeklyPlanRequest; plan: WeeklyPlan; createdAt: string };

export function validateWeeklyPlan(input: unknown, request: WeeklyPlanRequest): WeeklyPlan {
  const plan = input as WeeklyPlan | null;
  const keys = ['calories', 'protein', 'carbs', 'fat'] as const;
  const label = (text: unknown) => typeof text === 'string' && text.trim().length > 0;
  const validQuantity = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 100_000;
  const validIngredients = (items: Ingredient[], max: number) => Array.isArray(items) && items.length > 0 && items.length <= max &&
    items.every(item => label(item?.name) && validQuantity(item?.grams));
  if (!plan || !Array.isArray(plan.days) || plan.days.length !== 7) throw new Error('weeklyPlanInvalid');
  for (const day of plan.days) {
    if (!Array.isArray(day?.meals) || day.meals.length !== request.mealsPerDay || !day.totals) throw new Error('weeklyPlanInvalid');
    const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    for (const meal of day.meals) {
      if (!label(meal?.name) || !meal.nutrition || !validIngredients(meal.ingredients, 80) ||
        !Array.isArray(meal.instructions) || !meal.instructions.length || meal.instructions.length > 40 || !meal.instructions.every(label)) {
        throw new Error('weeklyPlanInvalid');
      }
      for (const key of keys) {
        const amount = meal.nutrition[key];
        if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) throw new Error('weeklyPlanInvalid');
        totals[key] += amount;
      }
    }
    if (!keys.every(key => Math.abs(day.totals[key] - totals[key]) <= 0.01 && typeof day.totals[key] === 'number' &&
      Math.abs(totals[key] - request.targets[key]) <= request.targets[key] * 0.05 + 1e-8)) throw new Error('weeklyPlanInvalid');
  }
  return { days: plan.days };
}

export function weeklyPlanRequest(journal: Journal, locale: Language, mealsPerDay: MealCount) {
  if (hasDeclaredFoodAllergy(journal.profile)) return { error: 'weeklyPlanRestrictions' } as const;
  if (safety(journal.profile) !== 'standard') return { error: 'weeklyPlanScreening' } as const;
  const preference = value(journal.profile, 'preferences');
  if (preference !== 'balanced') {
    return { error: 'weeklyPlanRestrictions' } as const;
  }
  const targets = journal.targets ?? energy(journal.profile);
  if (!targets) return { error: 'weeklyPlanTargetsNeeded' } as const;
  const { calories, protein, carbs, fat } = targets;
  const valid = [calories, protein, carbs, fat].every(amount => Number.isFinite(amount) && amount >= 1) &&
    calories >= 1600 && calories <= 5000 && protein <= 1500 && carbs <= 1500 && fat <= 667 &&
    Math.abs(4 * protein + 4 * carbs + 9 * fat - calories) <= calories * 0.05 + 1e-8;
  if (!valid) return { error: 'weeklyPlanTargetsNeeded' } as const;
  return { request: { locale, mealsPerDay, targets: { calories, protein, carbs, fat } } satisfies WeeklyPlanRequest };
}

export function sameWeeklyMenu(a: WeeklyPlan, b: WeeklyPlan) {
  const signature = (plan: WeeklyPlan) => JSON.stringify(plan.days.map(day => day.meals
    .map(meal => meal.ingredients.map(ingredient => ingredient.name.toLowerCase()).sort().join('|'))
    .sort()).map(day => JSON.stringify(day)).sort());
  return signature(a) === signature(b);
}

export function sameWeeklyPlanRequest(a: WeeklyPlanRequest, b: WeeklyPlanRequest) {
  return a.locale === b.locale && a.mealsPerDay === b.mealsPerDay &&
    a.targets.calories === b.targets.calories && a.targets.protein === b.targets.protein &&
    a.targets.carbs === b.targets.carbs && a.targets.fat === b.targets.fat;
}
