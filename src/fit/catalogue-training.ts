import { choices, dayKey, numeric, value, type Journal } from './model';
import { exerciseRecord, type Exercise, type ExerciseRecord } from './exercise-library';
import { importedExerciseRecords } from './imported-exercise-catalog';
import { exerciseMediaBlocksGeneration } from './exercise-review';

const DAY = 86_400_000;
export const catalogueGroups = ['legs', 'chest', 'backMuscles', 'shoulders', 'glutes', 'core', 'arms'] as const;

export function roomFor(journal: Journal) {
  return journal.trainingRooms?.find(room => room.id === journal.activeTrainingRoomId);
}

export function catalogueEquipment(journal: Journal) {
  const room = roomFor(journal);
  if (room) return new Set(room.equipment);
  const legacy = choices(journal.profile, 'equipment');
  const equipment = new Set<string>();
  if (legacy.includes('dumbbells')) equipment.add('dumbbell');
  if (legacy.includes('barbells')) equipment.add('barbell');
  if (legacy.includes('bands')) equipment.add('resistance_band');
  return equipment;
}

export function isCatalogueExerciseCompatible(journal: Journal, record: ExerciseRecord, equipment = catalogueEquipment(journal), historical = false) {
  const level = value(journal.profile, 'experience');
  const eligible = record.id.startsWith('repdb:') || (!historical && record.id.startsWith('gymvisual:'));
  return eligible && (historical || !exerciseMediaBlocksGeneration(record.id)) && record.requiredEquipment?.every(item => equipment.has(item)) &&
    (record.difficulty === 'beginner' || (record.difficulty === 'intermediate' && ['intermediate', 'advanced'].includes(level)) || level === 'advanced') &&
    value(journal.profile, 'exercisePreference:' + record.id) !== 'exerciseExclude';
}

function kg(weight: string | null | undefined, unit: string | undefined) {
  return numeric(weight ?? '') * (unit === 'lb' ? 0.45359237 : 1);
}

export function recoveryByGroup(journal: Journal, date: Date) {
  const history = (journal.workoutHistory ?? []).filter(log => log.day <= dayKey(date));
  const peaks = new Map<string, number>();
  const load = new Map<string, number>();
  for (const log of history) {
    for (const [id, sets] of Object.entries(log.confirmedSets ?? {})) {
      for (const index of sets ?? []) {
        const weight = kg(log.weights?.[id as Exercise]?.[index], log.weightUnit);
        if (Number.isFinite(weight) && weight > 0 && log.weightUnit) peaks.set(id, Math.max(peaks.get(id) ?? 0, weight));
      }
    }
  }
  for (const log of history) {
    const age = Math.max(0, (date.getTime() - new Date(`${log.day}T12:00:00`).getTime()) / DAY);
    if (!Number.isFinite(age) || age > 7) continue;
    for (const [id, sets] of Object.entries(log.confirmedSets ?? {})) {
      const exercise = id as Exercise;
      const record = exerciseRecord(exercise);
      if (!record) continue;
      for (const index of sets ?? []) {
        const reps = numeric(log.repetitions?.[exercise]?.[index] ?? '');
        const seconds = numeric(log.seconds?.[exercise]?.[index] ?? '');
        const volume = record.timed ? seconds / 4 : reps;
        if (!Number.isFinite(volume) || volume <= 0) continue;
        const weight = kg(log.weights?.[exercise]?.[index], log.weightUnit);
        const peak = peaks.get(id) ?? 0;
        const intensity = log.weightUnit && Number.isFinite(weight) && peak > 0 ? Math.min(1, weight / peak) : 0.5;
        const effort = log.effort?.[exercise];
        const reserve = log.repsInReserve?.[exercise];
        const multiplier = effort === 'workoutEffortHard' || reserve === 0 || log.fatigue === 'fatigueHigh' ? 1.35
          : effort === 'workoutEffortEasy' || (reserve !== undefined && reserve >= 3) ? 0.8 : 1;
        const stimulus = (5 + Math.min(35, volume) * (0.45 + intensity * 0.55)) * multiplier * 2 ** (-age / 1.4);
        load.set(record.target, (load.get(record.target) ?? 0) + stimulus);
        for (const group of record.secondary) load.set(group, (load.get(group) ?? 0) + stimulus * 0.35);
      }
    }
  }
  return new Map(catalogueGroups.map(group => {
    const override = journal.recoveryOverrides?.[group];
    const percent = override?.day === dayKey(date) ? override.percent : Math.round(100 * Math.exp(-(load.get(group) ?? 0) / 75));
    return [group, Math.max(0, Math.min(100, percent))] as const;
  }));
}

export function isRecoveryWeek(journal: Journal, date: Date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getDay() + 6) % 7, 12);
  const previous = new Date(monday);
  previous.setDate(previous.getDate() - 7);
  const logs = (journal.workoutHistory ?? []).filter(log => log.day >= dayKey(previous) && log.day < dayKey(monday));
  const highFatigueDays = new Set(logs.filter(log => log.fatigue === 'fatigueHigh' &&
    Object.values(log.confirmedSets ?? {}).some(indices => indices?.length)).map(log => log.day));
  return highFatigueDays.size >= 2;
}

export function buildCatalogueSession(journal: Journal, date: Date, minutes: number, ordinal: number, split: string, historical = false) {
  const equipment = catalogueEquipment(journal);
  const level = value(journal.profile, 'experience');
  const recovery = recoveryByGroup(journal, date);
  const goals = choices(journal.profile, 'goals');
  const strength = goals.includes('strength');
  const endurance = goals.includes('endurance');
  const preferredSets = minutes >= 15 && level === 'advanced' ? 3 : 2;
  const recent = (journal.workoutHistory ?? []).filter(log => dayKey(date) >= log.day &&
    date.getTime() - new Date(`${log.day}T12:00:00`).getTime() <= 7 * DAY);
  const frequency = (record: ExerciseRecord) => recent.reduce((total, log) => total + (log.confirmedSets?.[record.id]?.length ?? 0), 0);
  const weeklySets = new Map<string, number>();
  for (const log of recent) {
    for (const [id, indices] of Object.entries(log.confirmedSets ?? {})) {
      const record = exerciseRecord(id as Exercise);
      if (!record || !indices?.length) continue;
      weeklySets.set(record.target, (weeklySets.get(record.target) ?? 0) + indices.length);
      for (const group of record.secondary) weeklySets.set(group, (weeklySets.get(group) ?? 0) + indices.length * 0.35);
    }
  }
  const eligible = importedExerciseRecords.filter(record => isCatalogueExerciseCompatible(journal, record, equipment, historical));
  const rotation = (id: string) => {
    let hash = 2166136261;
    for (const char of `${dayKey(date)}:${ordinal}:${id}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return (hash >>> 0) % 1000 / 1000;
  };
  const score = (record: ExerciseRecord) => {
    const preference = value(journal.profile, 'exercisePreference:' + record.id);
    return (recovery.get(record.target as typeof catalogueGroups[number]) ?? 100) / 12 - frequency(record) * 2 +
      (preference === 'exercisePrefer' ? 4 : preference === 'exerciseDeprioritize' ? -4 : 0) +
      (strength && record.timed ? -2 : 0) + rotation(record.id);
  };
  const lower = ['legs', 'glutes', 'core'];
  const upper = ['chest', 'backMuscles', 'shoulders', 'arms'];
  const templates = [
    { title: 'splitPushDay', groups: ['chest', 'shoulders', 'arms'], force: 'push' },
    { title: 'splitPullDay', groups: ['backMuscles', 'shoulders', 'arms'], force: 'pull' },
    { title: 'splitLegDay', groups: lower, force: undefined },
  ];
  const selection: { title: string; groups: readonly string[]; force?: string } = split === 'splitPushPullLegs' ? templates[ordinal % 3]
    : split === 'splitUpperLower' ? { title: ordinal % 2 ? 'lowerWorkout' : 'upperWorkout', groups: ordinal % 2 ? lower : upper }
    : { title: split === 'splitFullBody' ? 'fullBody' : split === 'splitFreshMuscles' ? split : 'splitCatalogue', groups: catalogueGroups };
  const percentages: ReadonlyMap<string, number> = recovery;
  const groupPriority = (group: string) => (percentages.get(group) ?? 0) - Math.min(30, (weeklySets.get(group) ?? 0) * 2);
  const groups = [...selection.groups].sort((a, b) => groupPriority(b) - groupPriority(a));
  const count = Math.min(6, Math.max(1, Math.floor(minutes / (preferredSets * (strength ? 2.1 : 1.75)))));
  const exercises = groups.flatMap(group => {
    if ((percentages.get(group) ?? 0) < 35) return [];
    const record = eligible.filter(item => item.target === group && (!selection.force || item.force === selection.force)).sort((a, b) => score(b) - score(a))[0];
    return record ? [record.id] : [];
  }).slice(0, count);
  if (!exercises.length) return;
  const sets = recent.at(-1)?.fatigue === 'fatigueHigh' ||
    exercises.some(id => (percentages.get(exerciseRecord(id)!.target) ?? 100) < 60) ? 2 : preferredSets;
  if (isRecoveryWeek(journal, date)) {
    return { title: 'catalogueRecoveryWeek', exercises, minutes, sets: Math.max(1, Math.floor(preferredSets * 2 / 3)),
      reps: strength ? 6 : endurance ? 12 : 10 };
  }
  return { title: selection.title, exercises, minutes, sets, reps: strength ? 6 : endurance ? 12 : 10 };
}

export function recommendTrainingLoad(journal: Journal, exercise: Exercise, targetReps: number, date: Date) {
  const record = exerciseRecord(exercise);
  const room = roomFor(journal);
  if (!room || record?.timed || !record?.requiredEquipment?.some(item => ['dumbbell', 'barbell', 'kettlebell', 'ez_bar'].includes(item))) return;
  const available = [...new Set(room.loadsKg)].filter(load => Number.isFinite(load) && load > 0).sort((a, b) => a - b);
  const history = (journal.workoutHistory ?? []).filter(log => log.confirmedSets?.[exercise]?.length && log.weightUnit && log.day <= dayKey(date)).slice(-2);
  const last = history.at(-1);
  if (!last || !available.length) return;
  const performed = last.confirmedSets![exercise]!.map(index => kg(last.weights?.[exercise]?.[index], last.weightUnit)).filter(weight => Number.isFinite(weight) && weight > 0);
  if (!performed.length) return;
  const base = Math.min(...performed);
  const matches = available.filter(weight => weight <= base + 0.005);
  if (!matches.length) return;
  const current = matches.at(-1)!;
  const missed = (log: typeof last) => log.confirmedSets![exercise]!.some(index => numeric(log.repetitions?.[exercise]?.[index] ?? '') < targetReps);
  const poorRecovery = (recoveryByGroup(journal, date).get(record.target as typeof catalogueGroups[number]) ?? 100) < 60;
  const stale = (date.getTime() - new Date(`${last.day}T12:00:00`).getTime()) / DAY > 14;
  if (poorRecovery || stale || missed(last) || last.fatigue === 'fatigueHigh' || last.effort?.[exercise] === 'workoutEffortHard' || last.repsInReserve?.[exercise] === 0) {
    return available.filter(weight => weight < current).at(-1) ?? current;
  }
  if (isRecoveryWeek(journal, date)) return current;
  const maximumIncrease = value(journal.profile, 'experience') === 'beginner' ? 1.025 : choices(journal.profile, 'goals').includes('strength') ? 1.05 : 1.04;
  const comparable = (log: typeof last) => log.confirmedSets![exercise]!.length >= 2 && log.confirmedSets![exercise]!.every(index =>
    Math.abs(kg(log.weights?.[exercise]?.[index], log.weightUnit) - base) <= 0.005);
  if (history.length < 2 || base - current > 0.005 || history.some(log => missed(log) || !comparable(log) ||
    log.fatigue === 'fatigueHigh' || log.effort?.[exercise] === 'workoutEffortHard' ||
    !(log.repsInReserve?.[exercise] !== undefined ? log.repsInReserve[exercise]! >= 3 : log.effort?.[exercise] === 'workoutEffortEasy'))) return current;
  return available.find(weight => weight > current && weight <= current * maximumIncrease + 0.001) ?? current;
}
