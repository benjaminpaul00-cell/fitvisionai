import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AdBanner, useFullscreenAd } from './ads';
import { ExerciseDemo } from './exercise-demo';
import { isCatalogueExerciseCompatible, recommendTrainingLoad, recoveryByGroup } from './catalogue-training';
import { importedExerciseRecords, importedExerciseRows } from './imported-exercise-catalog';
import { exerciseDetails, exercisePresentation } from './exercise-presentation';
import { TrainingRooms } from './training-rooms';
import { TrainingLoadMap } from './training-load-map';
import { filterReferenceExercises, referenceExerciseCount, referenceLevels, type ReferenceLevel } from './exercise-reference';
import { artwork } from './artwork';
import { exerciseLibrary, exerciseRecord, filterExercises, type ExerciseEquipment } from './exercise-library';
import { choices, dayKey, daysEnding, numeric, safety, value } from './model';
import { syncWorkoutRest } from './reminders';
import { useFit } from './state';
import { activeWorkoutAlternatives, beginPreparedWorkout, editActiveWorkoutExercise, replaceActiveWorkoutExercise, exercisePreference, exercisePreferences, exerciseSubstitutes, finishSavedWorkout, getJournalWorkout, moveActiveWorkoutExercise, nextRepetitionTarget, recentTrainingLoad, resizeWorkoutSets, resumableWorkout, savedWorkoutPlan, scheduled, scheduledWorkoutCount, toggleWorkoutSet, trainingSplit, trainingSplits, workoutGuidance, workoutSetSummary, workoutWeekdays, type Exercise } from './training';
import { Bar, Button, Card, Field, Hero, Icon, Screen, Segments, Selection, Txt, color, styles } from './ui';

export function Workout() {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage;
  const { journal, update, updateAndSave } = useFit();
  const interstitial = useFullscreenAd('interstitial');
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const [tab, setTab] = useState<'myPlan' | 'exercises'>('myPlan');
  const [open, setOpen] = useState(false);
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [referenceLevel, setReferenceLevel] = useState<ReferenceLevel>('allExercises');
  const [referenceLimit, setReferenceLimit] = useState(15);
  const [referenceOpen, setReferenceOpen] = useState<string>();
  const [equipmentFilter, setEquipmentFilter] = useState<ExerciseEquipment | 'allExercises'>('allExercises');
  const [expandedExercise, setExpandedExercise] = useState<Exercise>();
  const [rest, setRest] = useState(0);
  const [addQuery, setAddQuery] = useState<string>();
  const profile = journal.profile;
  const mode = safety(profile);
  const saved = resumableWorkout(journal);
  const sessionDate = new Date(`${saved?.day ?? dayKey()}T12:00:00`);
  const baseWorkout = getJournalWorkout(journal, sessionDate, {});
  const workout = saved ? savedWorkoutPlan(journal) : getJournalWorkout(journal, sessionDate);
  const today = dayKey();
  const days = daysEnding(new Date(), 7);
  const nextDays = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return date;
  });
  const week = days.filter(date => journal.workouts.includes(dayKey(date))).length;
  const dailyVolume = new Map<string, number>();
  for (const log of journal.workoutHistory ?? []) {
    if (!log.weightUnit) continue;
    const volumeKg = workoutSetSummary(log).knownVolume * (log.weightUnit === 'lb' ? 0.45359237 : 1);
    dailyVolume.set(log.day, (dailyVolume.get(log.day) ?? 0) + volumeKg);
  }
  const maxWeekVolume = Math.max(...days.map(date => dailyVolume.get(dayKey(date)) ?? 0));
  const formattedDay = new Intl.DateTimeFormat(i18n.resolvedLanguage, { weekday: 'short', month: 'short', day: 'numeric' });
  const goal = scheduledWorkoutCount(profile);
  const plannedToday = scheduled(new Date(), profile);
  const imperial = value(profile, 'measurements') === 'imperial';
  const filteredExercises = filterExercises(exerciseQuery, equipmentFilter, key => t(key));
  const illustratedMatches = tab === 'exercises' ? importedExerciseRows.filter(row => {
    const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
    const equipment: Record<ExerciseEquipment, boolean> = {
      bodyweight: row.bodyweight, dumbbells: row.equipment === 'dumbbell',
      barbells: ['barbell', 'ez_bar'].includes(row.equipment ?? ''), bands: row.equipment === 'resistance_band',
      machines: /machine|cable/.test(row.equipment ?? ''),
    };
    const record = exerciseRecord(row.id as Exercise);
    return (equipmentFilter === 'allExercises' || equipment[equipmentFilter]) &&
      (referenceLevel === 'allExercises' || row.level === (referenceLevel === 'expert' ? 'advanced' : referenceLevel)) &&
      normalize([row.name, row.nameFr, row.nameEs, row.equipment, row.category, record && t(record.target),
        ...(record?.secondary.map(group => t(group)) ?? [])].join(' ')).includes(normalize(exerciseQuery));
  }) : [];
  const referenceMatches = tab === 'exercises' ? filterReferenceExercises(exerciseQuery, equipmentFilter, referenceLevel) : [];
  const exerciseIndex = Math.min(saved?.exerciseIndex ?? 0, Math.max(0, (workout?.exercises.length ?? 1) - 1));
  const activeExercise = workout?.exercises[exerciseIndex];
  const activeTimed = activeExercise ? Boolean(exerciseRecord(activeExercise)?.timed) : false;
  const suggestedLoad = activeExercise && workout ? recommendTrainingLoad(journal, activeExercise, workout.reps, sessionDate) : undefined;
  const exerciseName = (exercise: Exercise) => {
    return exercisePresentation(exercise, locale)?.name ?? t(exercise);
  };
  const deadline = saved?.restUntil;
  useEffect(() => { void syncWorkoutRest(deadline).catch(() => undefined); }, [deadline]);
  const resting = Boolean(deadline && rest > 0);
  useEffect(() => {
    if (!deadline || !open) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRest(seconds);
      if (!seconds) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [deadline, open]);
  const done = journal.workouts.includes(today);
  const active = open && Boolean(saved);
  const recording = active && !saved?.draft;
  const completed = workout?.exercises.filter(exercise => saved?.completed.includes(exercise)) ?? [];
  const personalRecords = new Map<Exercise, number>();
  const recentExercise = new Map<Exercise, { reps: string; weight?: string | null; unit?: string }>();
  const lastTrained = new Map<string, string>();
  for (const log of journal.workoutHistory ?? []) {
    for (const [exercise, confirmed] of Object.entries(log.confirmedSets ?? {}) as [Exercise, number[]][]) {
      const index = Math.max(...confirmed);
      const reps = log.repetitions?.[exercise]?.[index];
      if (reps) recentExercise.set(exercise, { reps, weight: log.weights?.[exercise]?.[index], unit: log.weightUnit });
    }
    try {
      const { exercises } = JSON.parse(log.plan) as { exercises?: Exercise[] };
      for (const exercise of exerciseLibrary) {
        if (exercises?.includes(exercise.id)) {
          for (const group of [exercise.target, ...exercise.secondary]) {
            if (log.day > (lastTrained.get(group) ?? '')) lastTrained.set(group, log.day);
          }
        }
      }
    } catch { /* Older sessions may lack an exercise list. */ }
    for (const [exercise, indices] of Object.entries(log.confirmedSets ?? {}) as [Exercise, number[]][]) {
      for (const index of indices) {
        const weight = log.weights?.[exercise]?.[index];
        const amount = numeric(weight ?? '') * ((log.weightUnit ?? (imperial ? 'lb' : 'kg')) === 'lb' ? 0.45359237 : 1);
        if (Number.isFinite(amount) && amount > 0) personalRecords.set(exercise, Math.max(personalRecords.get(exercise) ?? 0, amount));
      }
    }
  }
  const canStart = Boolean(workout && plannedToday && !done && !journal.activeWorkout);

  function start(draft = false) {
    setRest(0);
    update(previous => {
      const now = new Date();
      const day = dayKey(now);
      const plan = getJournalWorkout(previous, new Date(`${day}T12:00:00`));
      if (!plan || !scheduled(now, previous.profile) || previous.activeWorkout || previous.workouts.includes(day)) return previous;
      return { ...previous, activeWorkout: {
        day, plan: JSON.stringify(plan), completed: [],
        ...(draft ? { draft: true as const } : { runningSince: now.getTime() }),
        weightUnit: value(previous.profile, 'measurements') === 'imperial' ? 'lb' : 'kg',
      } };
    });
    setOpen(true);
  }

  function toggleExercise(exercise: Exercise) {
    update(previous => {
      const plan = savedWorkoutPlan(previous);
      const session = resumableWorkout(previous, plan);
      if (!session || !plan?.exercises.includes(exercise)) return previous;
      const items = session.completed;
      return { ...previous, activeWorkout: { ...session, completed: items.includes(exercise)
        ? items.filter(item => item !== exercise) : [...items, exercise] } };
    });
  }

  function changeExercise(index: number) {
    update(previous => {
      const session = resumableWorkout(previous);
      return session ? { ...previous, activeWorkout: { ...session, exerciseIndex: index } } : previous;
    });
  }

  function changeRest(seconds: number, now: number) {
    const restUntil = seconds > 0 ? now + seconds * 1000 : undefined;
    setRest(seconds);
    update(previous => {
      const session = resumableWorkout(previous);
      return session ? { ...previous, activeWorkout: { ...session, restUntil } } : previous;
    });
  }

  function discard() {
    setRest(0);
    update(previous => ({ ...previous, activeWorkout: undefined }));
    setOpen(false);
  }

  function editSet(exercise: Exercise, index: number, key: 'weights' | 'repetitions' | 'seconds', text: string) {
    const inputPattern = key === 'weights' ? /^\d{0,4}([.,]\d{0,2})?$/ : /^\d{0,3}$/;
    if (!inputPattern.test(text)) return;
    update(previous => {
      const session = resumableWorkout(previous);
      if (!session || session.confirmedSets?.[exercise]?.includes(index)) return previous;
      const values = [...(session[key]?.[exercise] ?? [])];
      values[index] = text;
      return { ...previous, activeWorkout: { ...session, [key]: { ...session[key], [exercise]: values } } };
    });
  }

  return <Screen tab>
    <View style={styles.spread}><Txt variant="heading">{t('workout')}</Txt><Icon name="barbell-outline" tint={color.green} /></View>
    <Segments options={['myPlan', 'exercises']} selected={tab} onChange={setTab} />
    {tab === 'myPlan' && <Hero image={artwork.training} height={235}>
      <Txt variant="label" style={{ color: color.green }}>{saved
        ? formattedDay.format(new Date(`${saved.day}T12:00:00`)) : t('todayPlan')}</Txt>
      <Txt variant="heading">{t(workout ? saved ? workout.title : done ? 'workoutDone' : plannedToday ? workout.title : 'noWorkout' : 'workout')}</Txt>
      {workout && (saved || (plannedToday && !done)) && <Txt variant="small">
        {new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'unit', unit: 'minute', unitDisplay: 'short' }).format(workout.minutes)} · {t('exerciseCount', { count: workout.exercises.length })}
      </Txt>}
      {canStart && <Button label={t('startWorkout')} icon="play" onPress={() => start()} />}
      {canStart && mode === 'standard' && <Button label={t('editPlannedWorkout')} tone="secondary" onPress={() => start(true)} />}
      {saved && !active && <Button label={t(saved.draft ? 'editPlannedWorkout' : 'resumeWorkout')} icon="play" onPress={() => {
        const now = Date.now();
        update(previous => {
          const session = resumableWorkout(previous);
          return session && !session.draft && !session.runningSince ? { ...previous, activeWorkout: { ...session, runningSince: now } } : previous;
        });
        setOpen(true);
      }} />}
    </Hero>}
    {tab === 'myPlan' && mode === 'standard' && !journal.activeWorkout && <Card>
      <Txt variant="section">{t('trainingSplitLabel')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {trainingSplits.map(split => <Button key={split} label={t(split)} tone={trainingSplit(profile) === split ? 'primary' : 'secondary'}
          onPress={() => update(previous => previous.activeWorkout ? previous : { ...previous, profile: { ...previous.profile, trainingSplit: split } })} />)}
      </View>
      {plannedToday && !workout && <Txt variant="small">{t('trainingSplitUnavailable')}</Txt>}
      <Txt variant="small">{t('workoutCustomDays')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {workoutWeekdays.map(day => <Button key={day} label={t(day)} tone={choices(profile, 'trainingWeekdays').includes(day) ? 'primary' : 'secondary'}
          onPress={() => update(previous => {
            if (previous.activeWorkout) return previous;
            const selected = choices(previous.profile, 'trainingWeekdays');
            const days = selected.includes(day) ? selected.filter(item => item !== day) : [...selected, day];
            return { ...previous, profile: { ...previous.profile, trainingWeekdays: days } };
          })} />)}
      </View>
    </Card>}
    {tab === 'myPlan' && mode === 'standard' && !journal.activeWorkout && <TrainingRooms />}
    {tab === 'myPlan' && canStart && workout && <Card>
      <Txt variant="section">{t('exercises')}</Txt>
      {workout.exercises.map(exercise => {
        const record = exerciseRecord(exercise);
        return <View key={exercise} style={styles.row}>
          <View style={{ width: 110 }}><ExerciseDemo exercise={exercise} compact /></View>
          <View style={styles.grow}><Txt>{exerciseName(exercise)}</Txt>
            {record && <Txt variant="small">{t(record.target)} · {record.secondary.map(group => t(group)).join(', ')}</Txt>}
            <Txt variant="small">{exercise === 'walking' ? `${workout.minutes} min` : record?.timed ? t('setsDuration', { sets: workout.sets, seconds: 20 }) : t('setsReps', { sets: workout.sets, reps: workout.reps })}</Txt>
          </View>
        </View>;
      })}
    </Card>}
    {tab === 'myPlan' && canStart && baseWorkout?.exercises.map(exercise => {
      const alternatives = exerciseSubstitutes(exercise, profile);
      if (!alternatives.length) return null;
      const selected = [exercise, ...alternatives].find(candidate => workout?.exercises.includes(candidate)) ?? exercise;
      return <Card key={exercise}>
        <Txt variant="section">{exerciseName(exercise)}</Txt>
        <Txt variant="small">{t('exerciseAlternatives')}</Txt>
        <Segments options={[exercise, ...alternatives]} selected={selected} onChange={replacement => update(previous => (
          previous.activeWorkout ? previous : { ...previous, exerciseChoices: { ...previous.exerciseChoices, [exercise]: replacement } }
        ))} />
      </Card>;
    })}
    <Card><View style={styles.row}><Icon name="shield-checkmark-outline" tint={mode === 'standard' ? color.green : color.warning} />
      <Txt variant="small" style={styles.grow}>{t(workoutGuidance(profile))}</Txt></View></Card>
    {journal.activeWorkout && !saved && <Card><Txt>{t('workoutChanged')}</Txt>
      <Button label={t('discardWorkout')} tone="secondary" onPress={discard} />
    </Card>}
    {workout && active && <Card>
      <Txt variant="section">{t('exercises')}</Txt>
      {saved?.draft && <Button label={t('startWorkout')} icon="play" onPress={() => {
        const now = Date.now();
        update(previous => beginPreparedWorkout(previous, now));
      }} />}
      {mode === 'standard' && workout.exercises.length < 12 && <>
        <Button tone="secondary" label={t(addQuery === undefined ? 'addWorkoutExercise' : 'cancel')} onPress={() => setAddQuery(addQuery === undefined ? '' : undefined)} />
        {addQuery !== undefined && <>
          <Field label={t('searchExercise')} value={addQuery} onChange={setAddQuery} />
          {importedExerciseRecords.filter(record => !workout.exercises.includes(record.id) &&
            exerciseName(record.id).toLowerCase().includes(addQuery.trim().toLowerCase()) && isCatalogueExerciseCompatible(journal, record))
            .slice(0, 8).map(record => <Button key={record.id} tone="secondary" label={exerciseName(record.id)} onPress={() => {
              update(previous => editActiveWorkoutExercise(previous, record.id, 'add'));
              setAddQuery(undefined);
            }} />)}
        </>}
      </>}
      {active && <>
        <Txt variant="small">{t('exerciseProgress', { current: completed.length, total: workout.exercises.length })}</Txt>
        <Bar fraction={completed.length / workout.exercises.length} />
      </>}
      <View style={styles.spread}>
        <Button tone="secondary" label={t('previousExercise')} disabled={exerciseIndex === 0}
          onPress={() => changeExercise(Math.max(0, exerciseIndex - 1))} />
        <Button tone="secondary" label={t('nextExercise')} disabled={exerciseIndex >= workout.exercises.length - 1}
          onPress={() => changeExercise(Math.min(workout.exercises.length - 1, exerciseIndex + 1))} />
      </View>
      {workout.exercises.slice(exerciseIndex, exerciseIndex + 1).map(exercise => <View key={exercise} style={{ gap: 6, paddingVertical: 6 }}>
        {editActiveWorkoutExercise(journal, exercise, 'remove') !== journal &&
          <Button tone="secondary" label={t('removeWorkoutExercise')} onPress={() => update(previous => editActiveWorkoutExercise(previous, exercise, 'remove'))} />}
        {workout.exercises.length > 1 && <View style={styles.spread}>
          <Button tone="secondary" label={t('moveExerciseEarlier')} disabled={exerciseIndex === 0}
            onPress={() => update(previous => moveActiveWorkoutExercise(previous, exercise, -1))} />
          <Button tone="secondary" label={t('moveExerciseLater')} disabled={exerciseIndex === workout.exercises.length - 1}
            onPress={() => update(previous => moveActiveWorkoutExercise(previous, exercise, 1))} />
        </View>}
        <Txt style={{ fontWeight: '800' }}>{exerciseName(exercise)}</Txt>
        <ExerciseDemo exercise={exercise} />
        {activeWorkoutAlternatives(journal, exercise).map(replacement => <Button key={replacement}
          tone="secondary" label={t('replaceWithExercise', { exercise: exerciseName(replacement) })}
          onPress={() => update(previous => replaceActiveWorkoutExercise(previous, exercise, replacement))} />)}
        <ExerciseInstructions exercise={exercise} />
          {recording && exercise !== 'walking' && <>
            <Txt variant="small">{activeTimed ? t('setsDuration', { sets: workout.sets, seconds: 20 }) : t('setsReps', { sets: workout.sets, reps: workout.reps })}</Txt>
            {suggestedLoad !== undefined && <Txt>{t('suggestedTrainingLoad', { kg: new Intl.NumberFormat(i18n.resolvedLanguage).format(suggestedLoad) })}</Txt>}
            {mode === 'standard' && workout.title !== 'catalogueRecoveryWeek' && nextRepetitionTarget(journal.workoutHistory, exercise, workout.reps, sessionDate) > workout.reps &&
              <Txt variant="small">{t('workoutOptionalRepProgression', { reps: workout.reps + 1 })}</Txt>}
            {recentExercise.has(exercise) && (() => {
              const last = recentExercise.get(exercise)!;
              return <Txt variant="small">{t('previousWorkoutSet', { reps: last.reps })}{last.weight ? ` · ${last.weight} ${last.unit ?? ''}` : ''}</Txt>;
            })()}
            <Txt variant="small">{t('exerciseLoadHint')}</Txt>
            {Array.from({ length: saved?.setCounts?.[exercise] ?? workout.sets }, (_, setIndex) => {
              const checked = saved?.confirmedSets?.[exercise]?.includes(setIndex) ?? completed.includes(exercise);
              return <View key={`${exercise}:${setIndex}`}>
              <View style={styles.row}>
              <View style={styles.grow}><Field numeric label={t(activeTimed ? 'setActualSeconds' : 'setActualReps', { set: setIndex + 1 })}
                value={(activeTimed ? saved?.seconds : saved?.repetitions)?.[exercise]?.[setIndex] ?? ''}
                onChange={text => editSet(exercise, setIndex, activeTimed ? 'seconds' : 'repetitions', text)} /></View>
              {!activeTimed && <View style={styles.grow}><Field numeric label={t('setWeight', { set: setIndex + 1, unit: saved?.weightUnit ?? (imperial ? 'lb' : 'kg') })}
                value={saved?.weights?.[exercise]?.[setIndex] ?? ''}
                onChange={text => editSet(exercise, setIndex, 'weights', text)} /></View>}
              </View>
              <Button tone="secondary" label={t(checked ? 'undoSetConfirmation' : 'confirmWorkoutSet', { set: setIndex + 1 })}
                disabled={!checked && !(numeric((activeTimed ? saved?.seconds : saved?.repetitions)?.[exercise]?.[setIndex] ?? '') > 0)}
                onPress={() => {
                  const now = Date.now();
                  update(previous => toggleWorkoutSet(previous, exercise, setIndex, now));
                }} />
            </View>;
            })}
            <View style={styles.row}>
              <Button tone="secondary" label={t('addWorkoutSet')} disabled={(saved?.setCounts?.[exercise] ?? workout.sets) >= 10}
                onPress={() => update(previous => resizeWorkoutSets(previous, exercise, 1))} />
              <Button tone="secondary" label={t('removeLastWorkoutSet')} disabled={(saved?.setCounts?.[exercise] ?? workout.sets) <= 1}
                onPress={() => update(previous => resizeWorkoutSets(previous, exercise, -1))} />
            </View>
            {completed.includes(exercise) && <View style={styles.column}>
              <Txt variant="small">{t('workoutEffortOptional')}</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(['workoutEffortEasy', 'workoutEffortModerate', 'workoutEffortHard'] as const).map(effort => <Button key={effort}
                  label={t(effort)} tone={saved?.effort?.[exercise] === effort ? 'primary' : 'secondary'} onPress={() => update(previous => {
                    const session = resumableWorkout(previous);
                    if (!session?.completed.includes(exercise)) return previous;
                    return { ...previous, activeWorkout: { ...session, effort: { ...session.effort, [exercise]: session.effort?.[exercise] === effort ? undefined : effort } } };
                  })} />)}
              </View>
              {!activeTimed && <>
                <Txt variant="small">{t('repsInReserve')}</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {[0, 1, 2, 3, 4, 5].map(reserve => <Button key={reserve} label={reserve === 5 ? '5+' : String(reserve)}
                    tone={saved?.repsInReserve?.[exercise] === reserve ? 'primary' : 'secondary'} onPress={() => update(previous => {
                      const session = resumableWorkout(previous);
                      if (!session?.completed.includes(exercise)) return previous;
                      return { ...previous, activeWorkout: { ...session, repsInReserve: { ...session.repsInReserve,
                        [exercise]: session.repsInReserve?.[exercise] === reserve ? undefined : reserve } } };
                    })} />)}
                </View>
              </>}
            </View>}
          </>}
        {recording && exercise === 'walking' && <Selection title={t('setComplete')} selected={completed.includes(exercise)} onPress={() => toggleExercise(exercise)} />}
          {recording && exercise !== 'walking' && <Button tone="secondary"
            label={resting ? t('stopRest') : t('startRest', { count: exerciseRecord(exercise)?.restSeconds ?? 60 })}
            onPress={() => {
              const seconds = resting ? 0 : exerciseRecord(exercise)?.restSeconds ?? 60;
              changeRest(seconds, Date.now());
            }} />}
          {active && resting && <>
            <Txt variant="section" style={{ textAlign: 'center' }}>{t('restTimer', { count: rest })}</Txt>
            <View style={styles.spread}>
              <Button tone="secondary" label="-15 s" onPress={() => changeRest(Math.max(0, rest - 15), Date.now())} />
              <Button tone="secondary" label="+15 s" disabled={rest >= 300} onPress={() => changeRest(Math.min(300, rest + 15), Date.now())} />
            </View>
          </>}
      </View>)}
      {saved?.draft && <Button label={t('discardWorkout')} tone="danger" onPress={discard} />}
      {recording && <>
        {completed.length === workout.exercises.length && <View style={styles.column}>
          <Txt variant="small">{t('workoutFatigueOptional')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(['fatigueLow', 'fatigueMedium', 'fatigueHigh'] as const).map(fatigue => <Button key={fatigue}
              label={t(fatigue)} tone={saved?.fatigue === fatigue ? 'primary' : 'secondary'} onPress={() => update(previous => {
                const session = resumableWorkout(previous);
                return session ? { ...previous, activeWorkout: { ...session, fatigue: session.fatigue === fatigue ? undefined : fatigue } } : previous;
              })} />)}
          </View>
        </View>}
        <Button label={t('finishWorkout')} disabled={completed.length !== workout.exercises.length} onPress={() => {
        setRest(0);
        setOpen(false);
        setTab('myPlan');
        void updateAndSave(finishSavedWorkout).then(saved => {
          if (saved && focused.current && mode === 'standard') interstitial.show();
        });
      }} />
        <Button label={t('pauseWorkout')} tone="secondary" onPress={() => {
          const now = Date.now();
          update(previous => {
            const session = resumableWorkout(previous);
            if (!session?.runningSince) return previous;
            return { ...previous, activeWorkout: { ...session, runningSince: undefined, restUntil: undefined,
              elapsedMs: (session.elapsedMs ?? 0) + Math.max(0, now - session.runningSince) } };
          });
          setRest(0); setTab('myPlan'); setOpen(false); setAddQuery(undefined);
        }} />
        <Button label={t('discardWorkout')} tone="danger" onPress={discard} /></>}
    </Card>}
    {tab === 'exercises' && <>
      <Card><Txt variant="section">{t('exerciseLibrary')}</Txt>
        <Field label={t('searchExercise')} value={exerciseQuery} onChange={query => { setExerciseQuery(query); setReferenceLimit(15); }} />
        <Segments options={['allExercises', 'bodyweight', 'dumbbells', 'barbells', 'bands', 'machines'] as const}
          selected={equipmentFilter} onChange={equipment => { setEquipmentFilter(equipment); setReferenceLimit(15); }} />
      </Card>
      {filteredExercises.map(exercise => <Card key={exercise.id}>
        <View style={styles.spread}><View style={{ flex: 1 }}><Txt variant="section">{t(exercise.id)}</Txt>
          <Txt variant="small">{t('targetMuscles')}: {t(exercise.target)}</Txt></View>
          <Button label={t(expandedExercise === exercise.id ? 'close' : 'details')} tone="secondary"
            onPress={() => setExpandedExercise(current => current === exercise.id ? undefined : exercise.id)} />
        </View>
        {expandedExercise === exercise.id && <View style={styles.column}>
          <ExerciseDemo exercise={exercise.id} />
          <Txt>{t(`${exercise.id}Hint`)}</Txt>
          <Txt variant="small">{t('exerciseDifficulty')}: {t(exercise.difficulty)}</Txt>
          <Txt variant="small">{t('equipment')}: {exercise.equipment.length ? exercise.equipment.map(item => t(item)).join(', ') : t('bodyweight')}</Txt>
          <Txt variant="small">{t('exerciseSafety')}</Txt>
          {!journal.activeWorkout && mode === 'standard' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {exercisePreferences.map(preference => <Button key={preference} label={t(preference)}
              tone={exercisePreference(profile, exercise.id) === preference ? 'primary' : 'secondary'} onPress={() => update(previous => (
                previous.activeWorkout ? previous : { ...previous, profile: { ...previous.profile, [`exercisePreference:${exercise.id}`]: preference } }
              ))} />)}
          </View>}
          <Txt variant="small">{t('exerciseAlternatives')}: {exercise.alternatives.map(item => t(item)).join(', ')}</Txt>
          {exercise.contraindications.length > 0 && <Txt variant="small">{t('avoidAreas')}: {exercise.contraindications.map(item => t(item)).join(', ')}</Txt>}
        </View>}
      </Card>)}
      <Card>
        <Txt variant="section">{t('illustratedCatalogue', { count: importedExerciseRows.length })}</Txt>
        <Txt variant="small">Gym visual · RepDB</Txt>
        {illustratedMatches.slice(0, referenceLimit).map(row => <View key={row.id}>
          <Button label={exerciseName(row.id as Exercise)} tone="secondary" onPress={() => setReferenceOpen(current => current === row.id ? undefined : row.id)} />
          {referenceOpen === row.id && <>
            <ExerciseDemo exercise={row.id as Exercise} />
            <ExerciseInstructions exercise={row.id as Exercise} />
            <ExerciseHistory exercise={row.id as Exercise} />
            {!journal.activeWorkout && exerciseRecord(row.id as Exercise) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {exercisePreferences.map(preference => <Button key={preference} label={t(preference)}
                tone={exercisePreference(profile, row.id as Exercise) === preference ? 'primary' : 'secondary'}
                onPress={() => update(previous => previous.activeWorkout ? previous : { ...previous,
                  profile: { ...previous.profile, [`exercisePreference:${row.id}`]: preference } })} />)}
            </View>}
          </>}
        </View>)}
        {referenceLimit < illustratedMatches.length && <Button label={t('referenceShowMore')} tone="secondary" onPress={() => setReferenceLimit(limit => limit + 15)} />}
      </Card>
      <Card>
        <Txt variant="section">{t('exerciseReference', { count: referenceExerciseCount })}</Txt>
        <Txt variant="small">{t('exerciseReferenceLanguage')}</Txt>
        <Segments options={referenceLevels} selected={referenceLevel} onChange={level => { setReferenceLevel(level); setReferenceLimit(15); }} />
        {!referenceMatches.length && <Txt variant="small">{t('noResults')}</Txt>}
        {referenceMatches.slice(0, referenceLimit).map(exercise => <View key={exercise.id}>
          <Button label={exercise.name} tone="secondary" onPress={() => setReferenceOpen(current => current === exercise.id ? undefined : exercise.id)} />
          {referenceOpen === exercise.id && <>
            <Txt variant="small">{[exercise.level, exercise.equipment, ...exercise.primaryMuscles, ...exercise.secondaryMuscles].filter(Boolean).join(' · ')}</Txt>
            {exercise.instructions.map((instruction, index) => <Txt key={index}>{index + 1}. {instruction}</Txt>)}
          </>}
        </View>)}
        {referenceLimit < referenceMatches.length && <Button label={t('referenceShowMore')} tone="secondary" onPress={() => setReferenceLimit(limit => limit + 15)} />}
      </Card>
      {!journal.activeWorkout && mode === 'standard' && <AdBanner />}
    </>}
    {tab === 'myPlan' && workout && <Card><Txt variant="section">{t('nextSevenWorkoutDays')}</Txt>
      {nextDays.map(date => {
        const plan = scheduled(date, profile) ? getJournalWorkout(journal, date) : undefined;
        return <View key={dayKey(date)} style={styles.row}>
          <Txt variant="small">{formattedDay.format(date)}</Txt>
          <Txt style={styles.grow}>{plan ? `${t(plan.title)} · ${plan.minutes} min` : t('noWorkout')}</Txt>
        </View>;
      })}
    </Card>}
    {tab === 'myPlan' && <Card><Txt variant="section">{t('weekly')}</Txt><Txt variant="small">{t('workoutCount', { count: week })}</Txt>
      <Bar fraction={week / goal} />
      {days.map(date => {
        const key = dayKey(date);
        const checked = journal.workouts.includes(key);
        return <View key={key} style={styles.spread}>
          <Txt variant="small">{formattedDay.format(date)}</Txt>
          <Txt variant="small" style={styles.grow}>{t(checked ? 'workoutDone' : scheduled(date, profile) ? getJournalWorkout(journal, date)?.title ?? 'noWorkout' : 'noWorkout')}</Txt>
          <Icon name={checked ? 'checkmark-circle' : 'ellipse-outline'} tint={checked ? color.green : color.muted} size={19} />
        </View>;
      })}
    </Card>}
    {tab === 'myPlan' && maxWeekVolume > 0 && <Card>
      <Txt variant="section">{t('workoutVolumeChart')}</Txt>
      {days.map(date => {
        const day = dayKey(date);
        const kg = dailyVolume.get(day) ?? 0;
        const displayed = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 }).format(imperial ? kg / 0.45359237 : kg);
        return <View key={day} style={styles.column}>
          <View style={styles.spread}><Txt variant="small">{formattedDay.format(date)}</Txt>
            <Txt variant="small">{displayed} {imperial ? 'lb' : 'kg'}</Txt></View>
          <Bar fraction={kg / maxWeekVolume} />
        </View>;
      })}
    </Card>}
    {tab === 'myPlan' && <Card><Txt variant="section">{t('personalRecords')}</Txt>
      {!personalRecords.size && <Txt variant="small">{t('noWorkoutHistory')}</Txt>}
      {[...personalRecords.entries()].map(([exercise, load]) => <View key={exercise} style={styles.spread}>
        <Txt variant="small">{exerciseName(exercise)}</Txt><Txt variant="small">{new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 }).format(imperial ? load / 0.45359237 : load)} {imperial ? 'lb' : 'kg'}</Txt>
      </View>)}
    </Card>}
    {tab === 'myPlan' && !journal.activeWorkout && <Card>
      <Txt variant="section">{t('muscleRecovery')}</Txt>
      <TrainingLoadMap scores={recentTrainingLoad(journal.workoutHistory, sessionDate)} lastTrained={lastTrained}
        recovery={recoveryByGroup(journal, sessionDate)} onAdjust={(group, percent) => update(previous => ({
          ...previous, recoveryOverrides: { ...previous.recoveryOverrides, [group]: { day: today, percent } },
        }))} />
      <Txt variant="small">{t('lastTrainedHint')}</Txt>
      {[...lastTrained].sort(([, a], [, b]) => b.localeCompare(a)).map(([group, day]) => <View key={group} style={styles.spread}>
        <Txt style={styles.grow}>{t(group)}</Txt>
        <Txt variant="small">{formattedDay.format(new Date(`${day}T12:00:00`))}</Txt>
      </View>)}
    </Card>}
    {tab === 'myPlan' && <Card><Txt variant="section">{t('workoutHistory')}</Txt>
      {!(journal.workoutHistory?.length) && <Txt variant="small">{t('noWorkoutHistory')}</Txt>}
      {[...(journal.workoutHistory ?? [])].reverse().slice(0, 10).map((log, index) => {
        const summary = workoutSetSummary(log);
        let savedPlan: { title?: string; exercises?: Exercise[]; sets?: number; reps?: number } = {};
        try { savedPlan = JSON.parse(log.plan); } catch { /* Ignore old or incomplete session data. */ }
        return <View key={`${log.day}:${index}`} style={{ gap: 4, paddingVertical: 6 }}>
          <View style={styles.spread}><Txt>{formattedDay.format(new Date(`${log.day}T12:00:00`))}</Txt>
            <Txt variant="small">{t(savedPlan.title ?? 'workout')}</Txt></View>
          <Txt variant="small">{(savedPlan.exercises ?? []).map(exerciseName).join(' · ')}</Txt>
          {summary.sets > 0 && <Txt variant="small">{t('confirmedWorkoutSummary', { sets: summary.sets, reps: summary.repetitions })}</Txt>}
          {Boolean(summary.holdSeconds) && <Txt variant="small">{t('recordedHoldDuration', { seconds: summary.holdSeconds })}</Txt>}
          {log.durationSeconds !== undefined && <Txt variant="small">{t('recordedWorkoutDuration', { minutes: Math.floor(log.durationSeconds / 60), seconds: log.durationSeconds % 60 })}</Txt>}
          {summary.weightedSets > 0 && <Txt variant="small">{t('recordedWorkoutVolume', { volume: new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 }).format(summary.knownVolume), unit: log.weightUnit ?? '' })}</Txt>}
          {(savedPlan.exercises ?? []).flatMap(exercise => (log.repetitions?.[exercise] ?? []).map((reps, set) => {
            if (!reps?.trim()) return null;
            const load = log.weights?.[exercise]?.[set];
            return <Txt key={`${exercise}:${set}`} variant="small">{exerciseName(exercise)} · {t('setActualReps', { set: set + 1 })} {reps}{load ? ` · ${load} ${log.weightUnit ?? ''}` : ''}</Txt>;
          }))}
        </View>;
      })}
    </Card>}
  </Screen>;
}

function ExerciseInstructions({ exercise }: { exercise: Exercise }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage;
  const presentation = exercisePresentation(exercise, locale);
  if (!presentation) return <Txt variant="small">{t(`${exercise}Hint`)}</Txt>;
  const details = exerciseDetails(exercise, locale);
  return <>
    {locale && !locale.startsWith(presentation.locale) && <Txt variant="small">{t('exerciseInstructionsEnglish')}</Txt>}
    {presentation.needsReview && <Txt variant="small">{t('exerciseTranslationPending')}</Txt>}
    {details && <>
      <Txt variant="small">{[details.category, details.level, details.equipment].join(' · ')}</Txt>
      {details.primary.length > 0 && <Txt variant="small">{t('targetMuscles')} · {details.primary.join(', ')}</Txt>}
      {details.secondary.length > 0 && <Txt variant="small">{t('exerciseSecondaryMuscles')} · {details.secondary.join(', ')}</Txt>}
    </>}
    {presentation.instructions.map((instruction, index) => <Txt key={index} variant="small">{index + 1}. {instruction}</Txt>)}
    {presentation.tips.length > 0 && <Txt variant="small">{t('exerciseTechniqueTips')} · {presentation.tips.join(' ')}</Txt>}
    {details && details.alternatives.length > 0 && <Txt variant="small">{t('exerciseCatalogueVariants')} · {details.alternatives.join(', ')}</Txt>}
  </>;
}

function ExerciseHistory({ exercise }: { exercise: Exercise }) {
  const { t, i18n } = useTranslation();
  const { journal } = useFit();
  const rows = [...journal.workoutHistory].reverse().filter(log => log.confirmedSets?.[exercise]?.length).slice(0, 8).map(log => {
    const indices = log.confirmedSets?.[exercise] ?? [];
    const peak = Math.max(0, ...indices.map(index => {
      const weight = numeric(log.weights?.[exercise]?.[index] ?? '');
      return log.weightUnit && Number.isFinite(weight) ? weight * (log.weightUnit === 'lb' ? 0.45359237 : 1) : 0;
    }));
    return { day: log.day, sets: indices.length, peak };
  });
  if (!rows.length) return null;
  const maximum = Math.max(...rows.map(row => row.peak));
  const imperial = value(journal.profile, 'measurements') === 'imperial';
  const numbers = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 });
  const dates = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  return <View style={styles.column}>
    <Txt variant="small">{t('exerciseMovementHistory')}</Txt>
    {rows.map(({ day, sets, peak }, index) => <View key={`${day}:${index}`} style={styles.column}>
      <Txt variant="small">{dates.format(new Date(`${day}T12:00:00`))} · {t('exerciseConfirmedSets', { count: sets })}
        {peak > 0 ? ` · ${numbers.format(imperial ? peak / 0.45359237 : peak)} ${imperial ? 'lb' : 'kg'}` : ''}</Txt>
      {peak > 0 && <Bar fraction={peak / maximum} />}
    </View>)}
  </View>;
}
