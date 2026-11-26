import { dayKey, daysEnding, type ChallengeKind, type ConsistencyChallenge, type Journal } from './model';

export type Achievement = { id: string; progress: number; target: number; earned: boolean };
export type ChallengeProgress = { progress: number; target: number; completed: boolean; expired: boolean; daysRemaining: number };

export function activityDays(journal: Journal) {
  return new Set([
    ...journal.foods.map(item => item.day),
    ...journal.workouts,
    ...Object.entries(journal.water).filter(([, amount]) => amount > 0).map(([day]) => day),
  ]);
}

export function currentLoggingStreak(journal: Journal, today = dayKey()) {
  const logged = activityDays(journal);
  let cursor = new Date(`${today}T12:00:00`);
  if (!logged.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (logged.has(dayKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}

export function achievements(journal: Journal): Achievement[] {
  const active = activityDays(journal);
  const waterDays = Object.values(journal.water).filter(amount => amount > 0).length;
  const definitions = [
    { id: 'firstMealBadge', progress: journal.foods.length, target: 1 },
    { id: 'firstWorkoutBadge', progress: journal.workouts.length, target: 1 },
    { id: 'hydrationWeekBadge', progress: waterDays, target: 7 },
    { id: 'fiveWorkoutsBadge', progress: journal.workouts.length, target: 5 },
    { id: 'threeMeasurementsBadge', progress: journal.measurements.length, target: 3 },
    { id: 'steadyMonthBadge', progress: highestMonthlyCount(active), target: 20 },
  ];
  return definitions.map(item => ({ ...item, earned: item.progress >= item.target }));
}

function highestMonthlyCount(days: Set<string>) {
  const months = new Map<string, number>();
  for (const day of days) {
    const month = day.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  return Math.max(0, ...months.values());
}

export function challengeProgress(journal: Journal, today = dayKey(), challenge = journal.consistencyChallenge): ChallengeProgress | undefined {
  if (!challenge) return;
  const start = new Date(`${challenge.startedOn}T12:00:00`);
  const end = new Date(start); end.setDate(end.getDate() + challenge.duration);
  const kind = challenge.kind ?? 'consistencyChallenge';
  const activity = {
    consistencyChallenge: () => activityDays(journal),
    workoutChallenge: () => new Set(journal.workouts),
    waterChallenge: () => new Set(Object.keys(journal.water).filter(day => journal.water[day] > 0)),
    mobilityChallenge: () => new Set(journal.workoutHistory
      .filter(session => (session.title ?? (session.plan.includes('"title":"mobilitySession"') ? 'mobilitySession' : '')) === 'mobilitySession')
      .map(session => session.day)),
    mealChallenge: () => new Set(journal.foods.map(food => food.day)),
  };
  const active = activity[kind]();
  let progress = 0;
  let daysRemaining = 0;
  for (let offset = 0; offset < challenge.duration; offset++) {
    const day = new Date(start); day.setDate(start.getDate() + offset);
    const key = dayKey(day);
    if (key <= today && active.has(key)) progress++;
    if (key >= today) daysRemaining++;
  }
  const target = Math.ceil(challenge.duration * (kind === 'workoutChallenge' || kind === 'mobilityChallenge' ? 2 / 7 : 0.7));
  return {
    progress,
    target,
    completed: progress >= target,
    expired: today >= dayKey(end) && progress < target,
    daysRemaining,
  };
}

export function report(journal: Journal, days: number, end = new Date()) {
  const keys = new Set(daysEnding(end, days).map(dayKey));
  return {
    days,
    foodEntries: journal.foods.filter(item => keys.has(item.day)).length,
    workouts: journal.workouts.filter(day => keys.has(day)).length,
    waterMl: Object.entries(journal.water).filter(([day]) => keys.has(day)).reduce((sum, [, amount]) => sum + amount, 0),
    activeDays: [...activityDays(journal)].filter(day => keys.has(day)).length,
  };
}

export function startChallenge(duration: 7 | 14 | 30, kind: ChallengeKind, today = dayKey()): ConsistencyChallenge {
  return { startedOn: today, duration, kind };
}
