import type { Journal, Language } from './model';

export function exportContent(journal: Journal, language: Language, date = new Date()) {
  return {
    formatVersion: 1,
    exportedAt: date.toISOString(),
    language,
    profile: journal.profile,
    nutritionTargets: journal.targets,
    foods: journal.foods,
    favoriteFoods: journal.favorites,
    favoriteMeals: journal.favoriteMeals,
    favoriteRecipes: journal.favoriteRecipes,
    plannedMeals: journal.planned,
    weeklyMealPlan: journal.weeklyMealPlan,
    hydration: journal.water,
    workoutDays: journal.workouts,
    workoutHistory: journal.workoutHistory,
    measurements: journal.measurements,
    bodyPhotos: journal.photos.map(({ angle, day }) => ({ angle, day })),
    notificationPreferences: journal.reminderPrefs ?? {},
    notificationFrequency: journal.reminderFrequency ?? {},
    loggingGoals: journal.loggingGoals,
    activeChallenge: journal.consistencyChallenge,
    challengeHistory: journal.challengeHistory ?? [],
    coachHistory: journal.coachHistory ?? [],
  };
}
