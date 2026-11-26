import { choices, numeric, safety, value, type ExerciseChoices, type Journal, type Profile, type WorkoutLog } from './model';
import { exerciseLibrary, exerciseRecord, type Exercise } from './exercise-library';
import { importedExerciseRecords } from './imported-exercise-catalog';
import { buildCatalogueSession, isCatalogueExerciseCompatible, roomFor } from './catalogue-training';

export type { Exercise } from './exercise-library';

export const trainingSplits = ['splitAutomatic', 'splitFullBody', 'splitUpperLower', 'splitPushPullLegs', 'splitFreshMuscles', 'splitCatalogue'] as const;
export const exercisePreferences = ['exerciseNeutral', 'exercisePrefer', 'exerciseDeprioritize', 'exerciseExclude'] as const;
export const workoutWeekdays = ['workoutMon', 'workoutTue', 'workoutWed', 'workoutThu', 'workoutFri', 'workoutSat', 'workoutSun'] as const;
type TrainingSplit = typeof trainingSplits[number];

export function trainingSplit(profile: Profile): TrainingSplit {
  return trainingSplits.find(split => split === value(profile, 'trainingSplit')) ?? 'splitAutomatic';
}

export function exercisePreference(profile: Profile, exercise: Exercise) {
  return exercisePreferences.find(preference => preference === value(profile, `exercisePreference:${exercise}`)) ?? 'exerciseNeutral';
}

const regions: Partial<Record<Exercise, string[]>> = {
  walking: ['lowerBack', 'hips', 'knees', 'ankles', 'feet'],
  squat: ['upperBack', 'lowerBack', 'hips', 'knees', 'ankles', 'feet'],
  pushup: ['neck', 'shoulders', 'elbows', 'wrists', 'upperBack'],
  row: ['neck', 'shoulders', 'elbows', 'wrists', 'upperBack', 'lowerBack', 'hips'],
  bridge: ['neck', 'upperBack', 'lowerBack', 'hips', 'knees', 'ankles', 'feet'],
  bandRow: ['neck', 'shoulders', 'elbows', 'wrists', 'upperBack'],
  machineRow: ['neck', 'shoulders', 'elbows', 'wrists', 'upperBack', 'lowerBack'],
  barbellSquat: ['neck', 'upperBack', 'lowerBack', 'hips', 'knees', 'ankles', 'feet'],
  dumbbellPress: ['neck', 'shoulders', 'elbows', 'wrists', 'upperBack'],
  deadBug: ['lowerBack', 'hips'],
  calfRaise: ['ankles', 'feet', 'knees'],
  dumbbellCurl: ['shoulders', 'elbows', 'wrists'],
};

export function exerciseSubstitutes(exercise: Exercise, profile: Profile) {
  if (safety(profile) !== 'standard') return [];
  const original = exerciseLibrary.find(item => item.id === exercise);
  if (!original) return [];
  const equipment = choices(profile, 'equipment');
  return exerciseLibrary.filter(candidate => original.alternatives.includes(candidate.id) && exercisePreference(profile, candidate.id) !== 'exerciseExclude' &&
    candidate.target === original.target &&
    candidate.equipment.every(item => item === 'bodyweight' || equipment.includes(item)) &&
    (!candidate.equipment.includes('machines') || value(profile, 'location') === 'gym') &&
    (candidate.difficulty === 'beginner' || ['intermediate', 'advanced'].includes(value(profile, 'experience'))))
    .map(candidate => candidate.id);
}

function sessionAlternatives(journal: Journal, exercise: Exercise) {
  if (!exercise.includes(':')) return exerciseSubstitutes(exercise, journal.profile);
  if (safety(journal.profile) !== 'standard') return [];
  const original = exerciseRecord(exercise);
  if (!original) return [];
  return importedExerciseRecords.filter(record => record.id !== exercise && record.target === original.target &&
    record.timed === original.timed && record.force === original.force && isCatalogueExerciseCompatible(journal, record))
    .slice(0, 6).map(record => record.id);
}

export function getWorkout(profile: Profile, substitutions?: ExerciseChoices, date?: Date) {
  const mode = safety(profile);
  if (mode === 'clearance') return;
  const injuries = choices(profile, 'injuries');
  const historyOnly = mode === 'adapted' &&
    choices(profile, 'medical').length === 1 && choices(profile, 'medical')[0] === 'none' &&
    value(profile, 'injuryStatus') === 'historical' && !value(profile, 'movement').trim() &&
    injuries.length > 0 && injuries.every(injury => !['none', 'private', 'other'].includes(injury));
  if (mode === 'adapted' && !historyOnly) return;
  const goals = choices(profile, 'goals');
  const equipment = choices(profile, 'equipment');
  const experience = value(profile, 'experience');
  const minutes = Math.min(45, Math.max(5, numeric(value(profile, 'minutes')) || 20));
  const gym = value(profile, 'location') === 'gym';
  const squat: Exercise = equipment.includes('barbells') && gym ? 'barbellSquat' : 'squat';
  const press: Exercise = equipment.includes('dumbbells') ? 'dumbbellPress' : 'pushup';
  const pullingExercise: Exercise = equipment.includes('machines') && value(profile, 'location') === 'gym'
    ? 'machineRow' : equipment.includes('bands') ? 'bandRow' : equipment.includes('dumbbells') ? 'row' : 'bridge';
  let preferred: Exercise[] = goals.includes('strength') || goals.includes('build')
    ? [squat, press, pullingExercise]
    : goals.includes('mobility') ? ['walking', 'deadBug'] : ['walking'];
  let sessionTitle: string | undefined;
  if (date && !historyOnly && !goals.includes('mobility')) {
    const ordinal = trainingDays(profile).indexOf((date.getDay() + 6) % 7);
    const strength = goals.includes('strength') || goals.includes('build');
    if (strength && ordinal >= 0 && trainingDays(profile).length >= 4 && experience !== 'beginner') {
      preferred = ordinal % 2 === 0 ? [press, pullingExercise === 'bridge' ? 'deadBug' : pullingExercise] : [squat, 'bridge', 'deadBug'];
      sessionTitle = ordinal % 2 === 0 ? 'upperWorkout' : 'lowerWorkout';
    } else if (!strength && ordinal >= 0 && ordinal % 2 === 1 && !goals.includes('endurance') && minutes >= 15) {
      preferred = ['squat', 'pushup', 'bridge'];
    }
    if (minutes < 15) preferred = preferred.slice(0, 1);
  }
  const exercises = historyOnly ? preferred.filter(exercise => regions[exercise]?.every(region => !injuries.includes(region))) : preferred.map(exercise => {
    const replacement = substitutions?.[exercise];
    return replacement && exerciseSubstitutes(exercise, profile).includes(replacement) ? replacement : exercise;
  });
  if (!exercises.length) return;
  const title = historyOnly ? 'adaptedWorkout' : sessionTitle ?? (exercises.length >= 3 ? 'fullBody' : exercises.length === 2 ? 'mobilitySession' : exercises[0]);
  return {
    exercises,
    title,
    minutes: historyOnly ? Math.min(10, minutes) : minutes,
    sets: historyOnly ? 1 : experience === 'advanced' ? 3 : 2,
    reps: historyOnly ? 5 : experience === 'beginner' ? 6 : experience === 'intermediate' ? 10 : 12,
  };
}

export function workoutGuidance(profile: Profile) {
  const mode = safety(profile);
  return mode === 'adapted' && getWorkout(profile) ? 'adaptedGuidance' : mode;
}

export function recentTrainingLoad(history: WorkoutLog[], date: Date) {
  const scores = new Map<string, number>();
  const targetTime = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTime();
  for (const log of history) {
    const age = (targetTime - new Date(`${log.day}T12:00:00`).getTime()) / 86_400_000;
    if (!Number.isFinite(age) || age < 0 || age > 7) continue;
    for (const record of exerciseLibrary) {
      for (const index of log.confirmedSets?.[record.id] ?? []) {
        const reps = numeric(log.repetitions?.[record.id]?.[index] ?? '');
        if (!Number.isFinite(reps) || reps <= 0) continue;
        const fatigueWeight = log.fatigue === 'fatigueHigh' || log.effort?.[record.id] === 'workoutEffortHard' ? 1.25 : 1;
        const contribution = Math.min(reps, 30) * 2 ** -age * fatigueWeight;
        scores.set(record.target, (scores.get(record.target) ?? 0) + contribution);
        for (const group of record.secondary) scores.set(group, (scores.get(group) ?? 0) + contribution * 0.5);
      }
    }
  }
  return scores;
}

export function getJournalWorkout(journal: Journal, date: Date, substitutions = journal.exerciseChoices) {
  return deriveJournalWorkout(journal, date, substitutions, false);
}

function deriveJournalWorkout(journal: Journal, date: Date, substitutions: Journal['exerciseChoices'], historical: boolean) {
  const base = getWorkout(journal.profile, substitutions, date);
  if (!base || safety(journal.profile) !== 'standard') return base;
  const preference = (id: Exercise) => exercisePreference(journal.profile, id);
  const split = trainingSplit(journal.profile);
  const ordinal = trainingDays(journal.profile).indexOf((date.getDay() + 6) % 7);
  if (split === 'splitCatalogue' || roomFor(journal)) {
    return ordinal >= 0 ? buildCatalogueSession(journal, date, base.minutes, ordinal, split, historical) : undefined;
  }
  const scores = recentTrainingLoad(journal.workoutHistory ?? [], date);
  if (split !== 'splitAutomatic' && ordinal >= 0) {
    const equipment = choices(journal.profile, 'equipment');
    const gym = value(journal.profile, 'location') === 'gym';
    const experienced = ['intermediate', 'advanced'].includes(value(journal.profile, 'experience'));
    const eligible = exerciseLibrary.filter(record => record.id !== 'walking' && !record.id.includes(':') && preference(record.id) !== 'exerciseExclude' &&
      record.equipment.every(item => item === 'bodyweight' || equipment.includes(item)) &&
      (!record.equipment.some(item => item === 'machines' || item === 'barbells') || gym) &&
      (record.difficulty === 'beginner' || experienced));
    const fullBody = ['legs', 'chest', 'backMuscles', 'core', 'glutes', 'arms'];
    const upper = ['chest', 'backMuscles', 'arms', 'core'];
    const lower = ['legs', 'glutes', 'core'];
    const [title, groups]: [string, string[]] = split === 'splitUpperLower' ? ordinal % 2 ? ['lowerWorkout', lower] : ['upperWorkout', upper]
      : split === 'splitPushPullLegs' ? ([['splitPushDay', ['chest', 'core']], ['splitPullDay', ['backMuscles', 'arms', 'core']], ['splitLegDay', lower]] as [string, string[]][])[ordinal % 3]
      : split === 'splitFreshMuscles' ? ['splitFreshMuscles', [...fullBody].sort((a, b) => (scores.get(a) ?? 0) - (scores.get(b) ?? 0))]
      : ['fullBody', fullBody];
    const count = base.minutes < 15 ? 1 : base.minutes < 30 || split === 'splitFreshMuscles' ? 3 : 5;
    const history = journal.workoutHistory ?? [];
    const recent = history.slice(-3);
    const exercises = groups.flatMap(group => {
      const candidates = eligible.filter(record => record.target === group);
      const frequency = (id: Exercise) => recent.reduce((sum, log) => sum + (log.confirmedSets?.[id]?.length ?? 0), 0) +
        (preference(id) === 'exercisePrefer' ? -3 : preference(id) === 'exerciseDeprioritize' ? 3 : 0);
      candidates.sort((a, b) => frequency(a.id) - frequency(b.id));
      const selected = candidates[0]?.id;
      if (!selected) return [];
      const alternative = substitutions?.[selected];
      return [alternative && eligible.some(record => record.id === alternative) && exerciseSubstitutes(selected, journal.profile).includes(alternative) ? alternative : selected];
    }).slice(0, count);
    // A pull session needs an actual pull movement and compatible equipment.
    if (!exercises.length || (title === 'splitPullDay' && !exercises.some(id => eligible.some(record => record.id === id && record.target === 'backMuscles')))) return;
    const goals = choices(journal.profile, 'goals');
    const reps = goals.includes('strength') ? experienced ? 6 : 8 : goals.includes('build') ? experienced ? 10 : 8 : base.reps;
    const sets = base.minutes < 15 ? Math.min(2, base.sets) : base.sets;
    return { ...base, title, exercises, sets, reps };
  }
  const allowed = base.exercises.filter(exercise => preference(exercise) !== 'exerciseExclude');
  if (!allowed.length) return;
  if (allowed.length < 2 || !scores.size) return { ...base, exercises: allowed };
  const score = (id: Exercise) => scores.get(exerciseLibrary.find(record => record.id === id)?.target ?? '') ?? 0;
  const exercises = allowed.sort((a, b) => a === 'walking' ? -1 : b === 'walking' ? 1 : score(a) - score(b));
  return { ...base, exercises };
}

export function savedWorkoutPlan(journal: Journal) {
  const active = journal.activeWorkout;
  if (!active || journal.workouts.includes(active.day)) return;
  const date = new Date(`${active.day}T12:00:00`);
  const base = [getJournalWorkout(journal, date), getWorkout(journal.profile, journal.exerciseChoices, date),
    getWorkout(journal.profile, journal.exerciseChoices)].find(plan => plan && active.plan === JSON.stringify(plan));
  const previous = !base && !active.draft ? deriveJournalWorkout(journal, date, journal.exerciseChoices, true) : undefined;
  const original = base ?? (previous && JSON.stringify(previous) === active.plan ? previous : undefined);
  if (!original) return;
  const exercises = original.exercises.map(exercise => active.replacements?.[exercise] ?? exercise);
  if (new Set(exercises).size !== exercises.length || original.exercises.some((exercise, index) =>
    exercise !== exercises[index] && !sessionAlternatives(journal, exercise).includes(exercises[index]))) return;
  const order = active.exerciseOrder;
  if (order && (!Array.isArray(order) || order.length !== exercises.length || new Set(order).size !== exercises.length ||
    order.some(index => !Number.isInteger(index) || index < 0 || index >= exercises.length))) return;
  const custom = active.exerciseList;
  if (custom && (!Array.isArray(custom) || custom.length < 1 || custom.length > 12 || new Set(custom).size !== custom.length ||
    custom.some(id => !exercises.includes(id) && !customExerciseAllowed(journal, id)))) return;
  return { ...original, exercises: custom ?? (order ? order.map(index => exercises[index]) : exercises) };
}

function customExerciseAllowed(journal: Journal, id: Exercise) {
  const record = exerciseRecord(id);
  return Boolean(record && safety(journal.profile) === 'standard' && isCatalogueExerciseCompatible(journal, record));
}

export function editActiveWorkoutExercise(journal: Journal, exercise: Exercise, operation: 'add' | 'remove'): Journal {
  const plan = savedWorkoutPlan(journal);
  const active = resumableWorkout(journal, plan);
  if (!plan || !active || safety(journal.profile) !== 'standard') return journal;
  const exists = plan.exercises.includes(exercise);
  if (operation === 'add' && (exists || plan.exercises.length >= 12 || !customExerciseAllowed(journal, exercise))) return journal;
  if (operation === 'remove' && (!exists || plan.exercises.length === 1 || hasExerciseData(active, exercise))) return journal;
  const exerciseList = operation === 'add' ? [...plan.exercises, exercise] : plan.exercises.filter(id => id !== exercise);
  const focused = plan.exercises[active.exerciseIndex ?? 0];
  const focus = operation === 'add' ? exerciseList.length - 1 : Math.max(0, exerciseList.indexOf(focused));
  return { ...journal, activeWorkout: { ...active, exerciseList, exerciseIndex: focus } };
}

function hasExerciseData(active: NonNullable<Journal['activeWorkout']>, exercise: Exercise) {
  return active.completed.includes(exercise) || Boolean(active.confirmedSets?.[exercise]?.length ||
    active.repetitions?.[exercise]?.some(Boolean) || active.weights?.[exercise]?.some(Boolean) || active.seconds?.[exercise]?.some(Boolean));
}

export function resumableWorkout(journal: Journal, workout = savedWorkoutPlan(journal)) {
  return workout ? journal.activeWorkout : undefined;
}

export function beginPreparedWorkout(journal: Journal, now: number): Journal {
  const active = resumableWorkout(journal);
  return active?.draft ? { ...journal, activeWorkout: { ...active, draft: undefined, runningSince: now } } : journal;
}

export function moveActiveWorkoutExercise(journal: Journal, exercise: Exercise, direction: -1 | 1): Journal {
  const plan = savedWorkoutPlan(journal);
  const active = resumableWorkout(journal, plan);
  if (!plan || !active) return journal;
  const position = plan.exercises.indexOf(exercise);
  const destination = position + direction;
  if (position < 0 || destination < 0 || destination >= plan.exercises.length) return journal;
  if (active.exerciseList) {
    const exerciseList = [...active.exerciseList];
    [exerciseList[position], exerciseList[destination]] = [exerciseList[destination], exerciseList[position]];
    return { ...journal, activeWorkout: { ...active, exerciseList, exerciseIndex: destination } };
  }
  const order = active.exerciseOrder ? [...active.exerciseOrder] : plan.exercises.map((_, index) => index);
  [order[position], order[destination]] = [order[destination], order[position]];
  return { ...journal, activeWorkout: { ...active, exerciseOrder: order, exerciseIndex: destination } };
}

export function finishSavedWorkout(journal: Journal, now = Date.now()): Journal {
  const workout = savedWorkoutPlan(journal);
  const active = resumableWorkout(journal, workout);
  if (!active || active.draft || !workout?.exercises.every(exercise => active.completed.includes(exercise))) return journal;
  return {
    ...journal,
    activeWorkout: undefined,
    workouts: [...journal.workouts, active.day],
    workoutHistory: [...(journal.workoutHistory ?? []), {
      day: active.day, plan: JSON.stringify(workout), title: workout.title, weights: active.weights,
      ...(active.runningSince || active.elapsedMs !== undefined ? {
        durationSeconds: Math.floor(((active.elapsedMs ?? 0) + (active.runningSince ? Math.max(0, now - active.runningSince) : 0)) / 1000),
      } : {}),
      repetitions: active.repetitions, seconds: active.seconds, repsInReserve: active.repsInReserve, confirmedSets: active.confirmedSets, fatigue: active.fatigue, effort: active.effort,
      weightUnit: active.weightUnit ?? (value(journal.profile, 'measurements') === 'imperial' ? 'lb' : 'kg'),
    }],
  };
}

export function activeWorkoutAlternatives(journal: Journal, exercise: Exercise) {
  const plan = savedWorkoutPlan(journal);
  const active = resumableWorkout(journal, plan);
  if (!active || !plan?.exercises.includes(exercise) || hasExerciseData(active, exercise)) return [];
  if (active.exerciseList) return sessionAlternatives(journal, exercise).filter(candidate => !plan.exercises.includes(candidate) && customExerciseAllowed(journal, candidate));
  const original = (Object.keys(active.replacements ?? {}) as Exercise[]).find(key => active.replacements?.[key] === exercise) ?? exercise;
  return [original, ...sessionAlternatives(journal, original)].filter(candidate => !plan.exercises.includes(candidate));
}

export function replaceActiveWorkoutExercise(journal: Journal, exercise: Exercise, replacement: Exercise): Journal {
  const active = journal.activeWorkout;
  if (!active || !activeWorkoutAlternatives(journal, exercise).includes(replacement)) return journal;
  if (active.exerciseList) {
    return { ...journal, activeWorkout: { ...active, exerciseList: active.exerciseList.map(id => id === exercise ? replacement : id) } };
  }
  const replacements = { ...active.replacements };
  const original = (Object.keys(replacements) as Exercise[]).find(key => replacements[key] === exercise) ?? exercise;
  if (replacement === original) delete replacements[original];
  else replacements[original] = replacement;
  return { ...journal, activeWorkout: { ...active, replacements } };
}

export function toggleWorkoutSet(journal: Journal, exercise: Exercise, index: number, now?: number): Journal {
  const plan = savedWorkoutPlan(journal);
  const active = resumableWorkout(journal, plan);
  if (!active || active.draft || !plan || exercise === 'walking' || !plan.exercises.includes(exercise)) return journal;
  const count = active.setCounts?.[exercise] ?? plan.sets;
  if (!Number.isInteger(index) || index < 0 || index >= count) return journal;
  const confirmed = active.confirmedSets?.[exercise] ?? (active.completed.includes(exercise) ? Array.from({ length: count }, (_, set) => set) : []);
  const field = exerciseRecord(exercise)?.timed ? active.seconds : active.repetitions;
  if (!confirmed.includes(index) && !(numeric(field?.[exercise]?.[index] ?? '') > 0)) return journal;
  const next = confirmed.includes(index) ? confirmed.filter(set => set !== index) : [...confirmed, index];
  const completed = active.completed.filter(item => item !== exercise);
  if (next.length === count) completed.push(exercise);
  const restUntil = now !== undefined && !confirmed.includes(index)
    ? now + (exerciseRecord(exercise)?.restSeconds ?? 60) * 1000 : active.restUntil;
  return { ...journal, activeWorkout: { ...active, completed, restUntil, confirmedSets: { ...active.confirmedSets, [exercise]: next } } };
}

export function resizeWorkoutSets(journal: Journal, exercise: Exercise, adjustment: -1 | 1): Journal {
  const plan = savedWorkoutPlan(journal);
  const active = resumableWorkout(journal, plan);
  if (!plan || !active || exercise === 'walking' || !plan.exercises.includes(exercise)) return journal;
  const count = active.setCounts?.[exercise] ?? plan.sets;
  const next = count + adjustment;
  if (next < 1 || next > 10) return journal;
  const prior = active.confirmedSets?.[exercise] ?? (active.completed.includes(exercise) ? Array.from({ length: count }, (_, index) => index) : []);
  const confirmed = prior.filter(index => index < next);
  const completed = active.completed.filter(item => item !== exercise);
  if (confirmed.length === next) completed.push(exercise);
  return { ...journal, activeWorkout: { ...active, completed,
    setCounts: { ...active.setCounts, [exercise]: next }, confirmedSets: { ...active.confirmedSets, [exercise]: confirmed },
    weights: { ...active.weights, [exercise]: active.weights?.[exercise]?.slice(0, next) ?? [] },
    repetitions: { ...active.repetitions, [exercise]: active.repetitions?.[exercise]?.slice(0, next) ?? [] },
    seconds: { ...active.seconds, [exercise]: active.seconds?.[exercise]?.slice(0, next) ?? [] },
  } };
}

export function workoutSetSummary(log: WorkoutLog) {
  let sets = 0;
  let repetitions = 0;
  let knownVolume = 0;
  let weightedSets = 0;
  let holdSeconds = 0;
  for (const [exercise, indices] of Object.entries(log.confirmedSets ?? {}) as [Exercise, number[]][]) {
    for (const index of indices) {
      if (exerciseRecord(exercise)?.timed) {
        const seconds = numeric(log.seconds?.[exercise]?.[index] ?? '');
        if (Number.isFinite(seconds) && seconds > 0) {
          sets += 1;
          holdSeconds += seconds;
        }
        continue;
      }
      const reps = numeric(log.repetitions?.[exercise]?.[index] ?? '');
      const weight = numeric(log.weights?.[exercise]?.[index] ?? '');
      if (!Number.isFinite(reps) || reps <= 0) continue;
      sets += 1;
      repetitions += reps;
      if (!Number.isFinite(weight) || weight <= 0) continue;
      weightedSets += 1;
      knownVolume += weight * reps;
    }
  }
  return { sets, repetitions, knownVolume, weightedSets, ...(holdSeconds ? { holdSeconds } : {}) };
}

export function nextRepetitionTarget(history: WorkoutLog[], exercise: Exercise, target: number, date: Date) {
  const recent = history.filter(log => log.confirmedSets?.[exercise]?.length).slice(-2);
  if (recent.length !== 2 || exercise === 'walking' || recent.some(log => log.fatigue === 'fatigueHigh' || log.effort?.[exercise] === 'workoutEffortHard')) return target;
  const daysSince = (date.getTime() - new Date(`${recent[1].day}T12:00:00`).getTime()) / 86_400_000;
  if (!Number.isFinite(daysSince) || daysSince < 0 || daysSince > 14) return target;
  const lastLoads = recent.map(log => log.confirmedSets![exercise]!.map(index => numeric(log.weights?.[exercise]?.[index] ?? '')));
  if (lastLoads.some(loads => loads.length < 2 || loads.some(load => !Number.isFinite(load) || load <= 0 || load !== lastLoads[0][0])) ||
    !recent[0].weightUnit || recent[0].weightUnit !== recent[1].weightUnit) return target;
  const completedTarget = recent.every(log => log.confirmedSets![exercise]!.every(index => numeric(log.repetitions?.[exercise]?.[index] ?? '') >= target));
  return completedTarget ? target + 1 : target;
}

function trainingDays(profile: Profile) {
  const preferred = choices(profile, 'trainingWeekdays');
  const selected = workoutWeekdays.flatMap((day, index) => preferred.includes(day) ? [index] : []);
  if (selected.length) return selected;
  const count = Math.min(7, Math.max(1, numeric(value(profile, 'days')) || 3));
  return Array.from({ length: count }, (_, index) => Math.floor(index * 7 / count));
}

export function scheduledWorkoutCount(profile: Profile) {
  return trainingDays(profile).length;
}

export function scheduled(date: Date, profile: Profile) {
  return trainingDays(profile).includes((date.getDay() + 6) % 7);
}
