import { dayKey, daysEnding, energy, totals, type Journal } from './model';
import { classifyCoachLocally } from './providers';

export type CoachFact = { key: 'coachRemainingCalories' | 'coachRemainingProtein' | 'coachLoggedWorkouts'; amount: number } |
  { key: 'coachTargetsMissing' };

export function coachFact(text: string, journal: Journal, date = new Date()): CoachFact | undefined {
  if (classifyCoachLocally(text) === 'medicalBoundary') return;
  const normalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(left|remain\w*|rest\w*|falt\w*|qued\w*)\b/.test(normalized)) {
    const key = /\b(protein\w*)\b/.test(normalized) ? 'protein' : /\b(calori\w*|kcal)\b/.test(normalized) ? 'calories' : undefined;
    if (!key) return;
    const target = journal.targets ?? energy(journal.profile);
    if (!target) return { key: 'coachTargetsMissing' };
    const summary = totals(journal.foods.filter(food => food.day === dayKey(date)));
    return { key: key === 'protein' ? 'coachRemainingProtein' : 'coachRemainingCalories', amount: Math.max(0, target[key] - summary[key]) };
  }
  if (/\b(week|semaine|semana)\b/.test(normalized) && /\b(workouts?|seances?|entrenamientos?)\b/.test(normalized)) {
    const dates = daysEnding(date, 7).map(day => dayKey(day));
    return { key: 'coachLoggedWorkouts', amount: dates.filter(day => journal.workouts.includes(day)).length };
  }
}
