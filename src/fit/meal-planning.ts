import { dayKey, uid, type Food, type SavedMeal } from './model';

export function addSavedMealToPlan(plan: Food[], meal: SavedMeal, startDay: string, days: 1 | 7) {
  const added: Food[] = [];
  const date = new Date(`${startDay}T12:00:00`);
  if (Number.isNaN(date.getTime())) return plan;
  const occupied = new Set(plan.filter(item => item.meal === meal.meal).map(item => item.day));
  for (let offset = 0; offset < days; offset++) {
    const day = dayKey(date);
    if (!occupied.has(day)) {
      added.push(...meal.entries.map(food => ({ ...food, id: uid(), day, meal: meal.meal })));
    }
    date.setDate(date.getDate() + 1);
  }
  return added.length ? [...plan, ...added] : plan;
}
