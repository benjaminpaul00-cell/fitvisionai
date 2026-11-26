import type { Exercise } from './training';
import type { CoachResult, Product } from './providers';
import type { SavedWeeklyPlan } from './weekly-meal-plan';

export const languages = ['en', 'fr', 'es-419'] as const;

export function removeLegacyShoppingData(journal: Journal): Journal {
  const saved = journal.weeklyMealPlan;
  const legacyPlan = saved?.plan && ('checked' in saved || 'groceryEdits' in saved ||
    'grocery' in saved.plan || 'grocery_list' in saved.plan || 'shopping_list' in saved.plan);
  if (!legacyPlan && !('groceryItems' in journal)) return journal;
  const cleaned = { ...journal };
  if ('groceryItems' in cleaned) delete cleaned.groceryItems;
  if (legacyPlan && saved) cleaned.weeklyMealPlan = { request: saved.request, createdAt: saved.createdAt, plan: { days: saved.plan.days } };
  return cleaned;
}
export type Language = typeof languages[number];
export const meals = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type Meal = typeof meals[number];
export type Recipe = 'salmon' | 'chickpeas';
export type ReminderCategory = 'workout' | 'meal' | 'water' | 'goal' | 'weekly' | 'measurement' | 'achievement';
export type ReminderFrequency = Partial<Record<'meal' | 'water' | 'goal', 'daily' | 'threeTimesWeekly'>>;
export type ChallengeKind = 'consistencyChallenge' | 'workoutChallenge' | 'waterChallenge' | 'mobilityChallenge' | 'mealChallenge';
export type ConsistencyChallenge = { startedOn: string; duration: 7 | 14 | 30; kind?: ChallengeKind };
export type ArchivedChallenge = ConsistencyChallenge & { completed?: boolean };
export type CoachTurn = { id: string; question: string; reply: CoachResult };

export const steps = [
  { id: 'personal', fields: ['name', 'age'] },
  { id: 'measurements', fields: ['height', 'weight', 'waist', 'chest', 'arm', 'hip', 'thigh'], options: ['metric', 'imperial'] },
  { id: 'goals', options: ['lose', 'build', 'maintain', 'endurance', 'strength', 'mobility', 'fitness', 'habits'], multi: true, fields: ['targetWeight', 'weeks'] },
  { id: 'medical', options: ['diabetes1', 'diabetes2', 'asthma', 'pressure', 'cardiac', 'respiratory', 'chronicPain', 'mobilityLimit', 'surgery', 'pregnancy', 'medication', 'restriction', 'none', 'private'], multi: true },
  { id: 'injuries', options: ['neck', 'shoulders', 'elbows', 'wrists', 'upperBack', 'lowerBack', 'hips', 'knees', 'ankles', 'feet', 'other', 'none', 'private'], multi: true, fields: ['movement'] },
  { id: 'injuryStatus', options: ['current', 'historical', 'none', 'private'] },
  { id: 'screening', options: ['chestPain', 'dizziness', 'fainting', 'breathlessness', 'medicalEvent', 'restriction', 'none', 'private'], multi: true },
  { id: 'smoking', options: ['never', 'former', 'current', 'private'] },
  { id: 'activity', options: ['sedentary', 'light', 'moderate', 'active'] },
  { id: 'experience', options: ['beginner', 'intermediate', 'advanced'] },
  { id: 'location', options: ['homeGym', 'gym', 'outdoors'] },
  { id: 'equipment', options: ['bodyweight', 'dumbbells', 'barbells', 'bands', 'machines'], multi: true },
  { id: 'availability', fields: ['days', 'minutes'] },
  { id: 'preferences', options: ['balanced', 'vegetarian', 'vegan', 'private'] },
  { id: 'allergies', fields: ['allergy'] },
  { id: 'physiology', options: ['female', 'male', 'private'] },
  { id: 'photos', photos: true },
  { id: 'plan' },
] as const;

export type Step = (typeof steps)[number];
export type Profile = Record<string, string | string[]>;

export function hasDeclaredInjury(profile: Profile) {
  return choices(profile, 'injuries').some(injury => injury !== 'none' && injury !== 'private');
}

export function showsProfileStep(step: Step, profile: Profile) {
  return step.id !== 'injuryStatus' || hasDeclaredInjury(profile);
}
export type Nutrients = { calories: number; protein: number; carbs: number; fat: number; fiber?: number; sugar?: number; sodium?: number };
export type Food = Nutrients & { id: string; name: string; grams: number; meal: Meal; day: string; source: string };
export type Measurement = { id: string; day: string; kg?: number; cm?: Record<string, number> };
export type Photo = { id: string; day: string; angle: 'front' | 'side' | 'back'; uri: string };
export type SavedMeal = { id: string; meal: Meal; entries: Food[] };
export type ExerciseChoices = Partial<Record<Exercise, Exercise>>;
export type TrainingRoom = { id: string; name: string; equipment: string[]; loadsKg: number[] };
type WorkoutSetValues = Partial<Record<Exercise, (string | null)[]>>;
type WorkoutSetData = { weights?: WorkoutSetValues; repetitions?: WorkoutSetValues; seconds?: WorkoutSetValues; repsInReserve?: Partial<Record<Exercise, number>>; weightUnit?: 'kg' | 'lb'; confirmedSets?: Partial<Record<Exercise, number[]>>; fatigue?: 'fatigueLow' | 'fatigueMedium' | 'fatigueHigh'; effort?: Partial<Record<Exercise, 'workoutEffortEasy' | 'workoutEffortModerate' | 'workoutEffortHard'>> };
export type ActiveWorkout = WorkoutSetData & { day: string; plan: string; completed: Exercise[]; setCounts?: Partial<Record<Exercise, number>>; replacements?: ExerciseChoices; exerciseIndex?: number; exerciseOrder?: number[]; exerciseList?: Exercise[]; restUntil?: number; runningSince?: number; elapsedMs?: number; draft?: true };
export type WorkoutLog = WorkoutSetData & { day: string; plan: string; title?: string; durationSeconds?: number };
export type Journal = {
  stage: number;
  onboarded: boolean;
  setupDeferred?: boolean;
  profile: Profile;
  foods: Food[];
  favorites: Food[];
  favoriteMeals: SavedMeal[];
  favoriteRecipes: Recipe[];
  planned: Food[];
  weeklyMealPlan?: SavedWeeklyPlan;
  recentCatalogFoods?: Product[];
  water: Record<string, number>;
  workouts: string[];
  workoutHistory: WorkoutLog[];
  exerciseChoices?: ExerciseChoices;
  trainingRooms?: TrainingRoom[];
  activeTrainingRoomId?: string;
  recoveryOverrides?: Record<string, { day: string; percent: number }>;
  activeWorkout?: ActiveWorkout;
  measurements: Measurement[];
  photos: Photo[];
  targets?: Nutrients;
  readSteps?: boolean;
  readSleep?: boolean;
  reminderPrefs?: Partial<Record<ReminderCategory, boolean>>;
  reminderFrequency?: ReminderFrequency;
  consistencyChallenge?: ConsistencyChallenge;
  challengeHistory?: ArchivedChallenge[];
  loggingGoals?: Partial<Record<7 | 30, number>>;
  coachHistory?: CoachTurn[];
};

export const emptyJournal: Journal = {
  stage: 0, onboarded: false, profile: {}, foods: [], favorites: [], favoriteMeals: [], favoriteRecipes: [], planned: [],
  water: {}, workouts: [], workoutHistory: [], measurements: [], photos: [],
};

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export const value = (profile: Profile, key: string) => typeof profile[key] === 'string' ? profile[key] : '';
export const choices = (profile: Profile, key: string): string[] => {
  const selection = profile[key];
  return Array.isArray(selection) ? selection : selection ? [selection] : [];
};
export const hasDeclaredFoodAllergy = (profile: Profile) => choices(profile, 'allergy').some(allergy => Boolean(allergy.trim()));
export function numeric(text: string) {
  const clean = text.trim().replace(',', '.');
  return !clean || /^(?:\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : NaN;
}
export const dayKey = (date = new Date()) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
};
export function daysEnding(date: Date, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(date);
    day.setDate(date.getDate() - count + index + 1);
    return day;
  });
}

export function metricWeight(profile: Profile, key = 'weight') {
  const amount = numeric(value(profile, key));
  return amount * (value(profile, 'measurements') === 'imperial' ? 0.45359237 : 1);
}

export function metricHeight(profile: Profile) {
  const amount = numeric(value(profile, 'height'));
  if (value(profile, 'measurements') !== 'imperial') return amount;
  return (amount * 12 + numeric(value(profile, 'inches'))) * 2.54;
}

export function measure(profile: Profile): Measurement {
  const cm: Record<string, number> = {};
  for (const key of ['waist', 'chest', 'arm', 'hip', 'thigh']) {
    const amount = numeric(value(profile, key));
    if (amount > 0) cm[key] = amount * (value(profile, 'measurements') === 'imperial' ? 2.54 : 1);
  }
  return { id: uid(), day: dayKey(), kg: metricWeight(profile), cm };
}

export function safety(profile: Profile): 'clearance' | 'adapted' | 'standard' {
  const medical = choices(profile, 'medical');
  const symptoms = choices(profile, 'screening');
  if (
    !(numeric(value(profile, 'age')) >= 18) ||
    symptoms.length === 0 ||
    symptoms.some(symptom => symptom !== 'none') ||
    medical.some(condition => ['diabetes1', 'diabetes2', 'pressure', 'cardiac', 'respiratory', 'surgery', 'pregnancy', 'medication', 'restriction'].includes(condition))
  ) return 'clearance';
  if (medical.length === 0 || medical.some(condition => condition !== 'none') ||
    choices(profile, 'injuries').some(injury => injury !== 'none') ||
    (!choices(profile, 'injuries').includes('none') &&
      (['current', 'historical'].includes(value(profile, 'injuryStatus')) || value(profile, 'movement').trim()))) return 'adapted';
  return 'standard';
}

export function energyEstimate(profile: Profile) {
  const age = numeric(value(profile, 'age'));
  const kg = metricWeight(profile);
  const cm = metricHeight(profile);
  const physiology = value(profile, 'physiology');
  if (!(age >= 18 && kg >= 25 && cm >= 100 && ['female', 'male'].includes(physiology)) || safety(profile) !== 'standard') return;
  const activity = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 }[value(profile, 'activity')] ?? 1.2;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (physiology === 'male' ? 5 : -161);
  const tdee = bmr * activity;
  const goals = choices(profile, 'goals');
  const targetKg = metricWeight(profile, 'targetWeight');
  let adjustment = 0;
  if (goals.includes('lose') && (!targetKg || targetKg < kg) && tdee >= 1800 && kg / ((cm / 100) ** 2) >= 25) adjustment = -250;
  if (goals.includes('build') && (!targetKg || targetKg > kg)) adjustment = 150;
  const calories = Math.round(Math.max(1600, tdee + adjustment));
  return { bmr, tdee, calories, adjustment: calories - Math.round(tdee) };
}

export function energy(profile: Profile): Nutrients | undefined {
  const estimate = energyEstimate(profile);
  if (!estimate) return;
  const { calories } = estimate;
  const kg = metricWeight(profile);
  const protein = Math.round(Math.min(kg * 1.2, calories * 0.30 / 4));
  const fat = Math.round(calories * 0.30 / 9);
  return { calories, protein, fat, carbs: Math.round((calories - protein * 4 - fat * 9) / 4) };
}

export function totals(entries: Food[]): Nutrients {
  const sum = entries.reduce((sum, food) => ({
    calories: sum.calories + food.calories, protein: sum.protein + food.protein,
    carbs: sum.carbs + food.carbs, fat: sum.fat + food.fat,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
  const optional = (key: 'fiber' | 'sugar' | 'sodium') => entries.length && entries.every(food => food[key] !== undefined)
    ? entries.reduce((total, food) => total + (food[key] ?? 0), 0)
    : undefined;
  return { ...sum, fiber: optional('fiber'), sugar: optional('sugar'), sodium: optional('sodium') };
}

export function foodNutrients(fields: Partial<Record<keyof Nutrients, string>>): Nutrients | undefined {
  const read = (key: keyof Nutrients) => fields[key]?.trim() ? numeric(fields[key] ?? '') : undefined;
  const protein = read('protein');
  const carbs = read('carbs');
  const fat = read('fat');
  if (protein === undefined || carbs === undefined || fat === undefined) return;
  const calories = read('calories') ?? Math.round((protein * 4 + carbs * 4 + fat * 9) * 10) / 10;
  const result = { calories, protein, carbs, fat, fiber: read('fiber'), sugar: read('sugar'), sodium: read('sodium') };
  return Object.values(result).every(amount => amount === undefined || (Number.isFinite(amount) && amount >= 0 && amount <= 100_000))
    ? result : undefined;
}

export function validStep(step: Step, profile: Profile) {
  switch (step.id) {
    case 'personal': {
      const age = numeric(value(profile, 'age'));
      return value(profile, 'name').trim().length > 0 && Number.isInteger(age) && age >= 18 && age <= 120;
    }
    case 'measurements': {
      const height = metricHeight(profile);
      const kg = metricWeight(profile);
      const inches = numeric(value(profile, 'inches'));
      return height >= 100 && height <= 250 && kg >= 25 && kg <= 450 &&
        (value(profile, 'measurements') !== 'imperial' || (Number.isInteger(numeric(value(profile, 'height'))) && inches >= 0 && inches < 12)) &&
        ['waist', 'chest', 'arm', 'hip', 'thigh'].every(key => !value(profile, key) || (numeric(value(profile, key)) > 0 && numeric(value(profile, key)) <= 400));
    }
    case 'availability': {
      const days = numeric(value(profile, 'days'));
      const minutes = numeric(value(profile, 'minutes'));
      return Number.isInteger(days) && days >= 1 && days <= 7 && minutes >= 5 && minutes <= 180;
    }
    case 'goals': {
      const weeks = numeric(value(profile, 'weeks'));
      const targetWeight = metricWeight(profile, 'targetWeight');
      return choices(profile, 'goals').length > 0 && (!value(profile, 'weeks') || (weeks >= 1 && weeks <= 104)) &&
        (!value(profile, 'targetWeight') || (targetWeight >= 25 && targetWeight <= 450));
    }
    case 'activity':
    case 'experience':
    case 'location':
    case 'screening':
      return choices(profile, step.id).length > 0;
    default:
      return true;
  }
}

export function toggleChoice(profile: Profile, step: Step, option: string): Profile {
  if (step.id === 'measurements') return switchUnits(profile, option);
  if (!('multi' in step)) return { ...profile, [step.id]: option };
  const selected = choices(profile, step.id);
  if (selected.includes(option)) return { ...profile, [step.id]: selected.filter(item => item !== option) };
  if (['none', 'private'].includes(option)) {
    if (step.id === 'injuries') return { ...profile, injuries: [option], injuryStatus: '', movement: '' };
    return { ...profile, [step.id]: [option] };
  }
  const exclusive = ['lose', 'build', 'maintain'];
  const remaining = selected.filter(item => !['none', 'private'].includes(item) && !(exclusive.includes(option) && exclusive.includes(item)));
  return { ...profile, [step.id]: [...remaining, option] };
}

function switchUnits(profile: Profile, unit: string): Profile {
  const imperial = unit === 'imperial';
  if (imperial === (value(profile, 'measurements') === 'imperial')) return { ...profile, measurements: unit };
  const converted: Profile = { ...profile, measurements: unit };
  const display = (amount: number) => String(Math.round(amount * 100) / 100);
  if (value(profile, 'height') && metricHeight(profile) > 0) {
    const height = metricHeight(profile);
    const inches = Math.round(height / 2.54 * 100) / 100;
    converted.height = imperial ? String(Math.floor(inches / 12)) : display(height);
    converted.inches = imperial ? display(inches % 12) : '';
  }
  for (const key of ['weight', 'targetWeight']) {
    if (value(profile, key) && metricWeight(profile, key) > 0) converted[key] = display(metricWeight(profile, key) / (imperial ? 0.45359237 : 1));
  }
  for (const key of ['waist', 'chest', 'arm', 'hip', 'thigh']) {
    const amount = numeric(value(profile, key));
    if (amount > 0) converted[key] = display(imperial ? amount / 2.54 : amount * 2.54);
  }
  return converted;
}
