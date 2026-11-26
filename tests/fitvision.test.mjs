import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { generateMealPlan, mealPlanInput, normalizeMealPlan } from '../server/meal-plan.mjs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/(journal-storage|auth)\.ts$/.test(context.parentURL ?? '') && Object.hasOwn(storageModules, specifier)) {
      const bindings = Object.keys(storageModules[specifier]);
      const module = `globalThis.fitvisionTestStorage[${JSON.stringify(specifier)}]`;
      const source = bindings.includes('default') ? `export default ${module}.default;` : `export const { ${bindings.join(', ')} } = ${module};`;
      return {
        url: `data:text/javascript,${encodeURIComponent(source)}`,
        shortCircuit: true,
      };
    }
    if (context.parentURL?.includes('/src/fit/') && /^\.\/[\w-]+(?:\.generated)?$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && url.includes('/src/fit/') && url.endsWith('.ts')) {
      return { format: 'module', source: stripTypeScriptTypes(readFileSync(new URL(url), 'utf8')), shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const legacyStorage = new Map();
const secureStorage = new Map();
const database = new DatabaseSync(':memory:');
const storageModules = {
  'react-native': { Platform: { OS: 'android' } },
  'expo-constants': { default: { executionEnvironment: 'standalone' } },
  'expo-apple-authentication': { isAvailableAsync: async () => false },
  '@react-native-async-storage/async-storage': {
    default: {
      getItem: async key => legacyStorage.get(key),
      removeItem: async key => legacyStorage.delete(key),
    },
  },
  'expo-sqlite': {
    openDatabaseAsync: async () => ({
      getFirstAsync: async (sql, ...args) => database.prepare(sql).get(...args),
      runAsync: async (sql, ...args) => database.prepare(sql).run(...args),
      execAsync: async sql => database.exec(sql),
    }),
  },
  'expo-secure-store': {
    getItemAsync: async key => secureStorage.get(key),
    setItemAsync: async (key, value) => secureStorage.set(key, value),
    deleteItemAsync: async key => secureStorage.delete(key),
  },
  'expo-crypto': {
    CryptoDigestAlgorithm: {},
    digestStringAsync: async () => { throw new Error('unexpected digest'); },
    randomUUID: () => { throw new Error('unexpected UUID'); },
    AESEncryptionKey: {
      import: async (key, encoding) => Buffer.from(key, encoding),
      generate: async () => ({ bytes: randomBytes(32), encoded(encoding) { return this.bytes.toString(encoding); } }),
    },
    AESSealedData: { fromCombined: value => Buffer.from(value, 'base64') },
    aesEncryptAsync: async (data, key) => {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key.bytes ?? key, iv);
      const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
      return { combined: encoding => Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(encoding) };
    },
    aesDecryptAsync: async (data, key) => {
      const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
      decipher.setAuthTag(data.subarray(12, 28));
      return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
    },
  },
};
globalThis.fitvisionTestStorage = storageModules;

const model = await import('../src/fit/model.ts');
const { activeWorkoutAlternatives, beginPreparedWorkout, editActiveWorkoutExercise, finishSavedWorkout, getJournalWorkout, getWorkout, moveActiveWorkoutExercise, nextRepetitionTarget, recentTrainingLoad, replaceActiveWorkoutExercise, resizeWorkoutSets, resumableWorkout, savedWorkoutPlan, scheduled, toggleWorkoutSet, workoutSetSummary } = await import('../src/fit/training.ts');
const { importedEquipment, importedExerciseRecords, importedExerciseRows } = await import('../src/fit/imported-exercise-catalog.ts');
const { exerciseRecord } = await import('../src/fit/exercise-library.ts');
const { exerciseMediaBlocksGeneration } = await import('../src/fit/exercise-review.ts');
const { exerciseDetails, exercisePresentation } = await import('../src/fit/exercise-presentation.ts');
const { exerciseTerm } = await import('../src/fit/exercise-glossary.ts');
const { buildCatalogueSession, catalogueGroups, isCatalogueExerciseCompatible, isRecoveryWeek, recoveryByGroup, recommendTrainingLoad } = await import('../src/fit/catalogue-training.ts');
const { achievements, challengeProgress, currentLoggingStreak, report, startChallenge } = await import('../src/fit/achievements.ts');
const { canShowInterstitial, interstitialPolicy } = await import('../src/fit/ad-policy.ts');
const { coachReply, findRememberedFoods, portion, rememberCatalogFood, searchFoods } = await import('../src/fit/providers.ts');
const { searchGenericFoods } = await import('../src/fit/generic-foods.ts');
const { coachFact } = await import('../src/fit/coach-context.ts');
const { createMongustoRecipeProvider } = await import('../src/fit/recipe-provider.ts');
const { addSavedMealToPlan } = await import('../src/fit/meal-planning.ts');
const { exportContent } = await import('../src/fit/export-content.ts');
const { sameWeeklyMenu, sameWeeklyPlanRequest, validateWeeklyPlan, weeklyPlanRequest } = await import('../src/fit/weekly-meal-plan.ts');
const { default: i18n } = await import('../src/fit/i18n.ts');
const nativeJournal = await import('../src/fit/journal-storage.ts');
const firebaseKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
process.env.EXPO_PUBLIC_FIREBASE_API_KEY = 'local-test';
globalThis.__DEV__ = false;
const { restore } = await import('../src/fit/auth.ts');
delete globalThis.__DEV__;
if (firebaseKey === undefined) delete process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
else process.env.EXPO_PUBLIC_FIREBASE_API_KEY = firebaseKey;

const profile = {
  age: '30', weight: '80', height: '180', physiology: 'male', goals: ['maintain'],
  medical: ['none'], screening: ['none'], injuries: ['none'],
};

test('catalogue cache retains source identities and serves offline portions', () => {
  const banana = { id: '173944', name: 'Plátano', source: 'fdc', per100: { calories: 89, protein: 1.09, carbs: 22.84, fat: 0.33 } };
  const packaged = { ...banana, id: '3017620422003', name: 'Product', source: 'off' };
  const recent = rememberCatalogFood(rememberCatalogFood([banana], packaged), banana);
  assert.deepEqual(recent, [banana, packaged]);
  assert.deepEqual(findRememberedFoods(recent, 'platano', false), [banana]);
  assert.deepEqual(findRememberedFoods(recent, packaged.id, true), [packaged]);
  assert.equal(portion(banana.per100, 150).calories, 133.5);
});

test('exercise reference dataset contains distinct and documented records', () => {
  const exercises = JSON.parse(readFileSync(new URL('../assets/data/exercise-reference.json', import.meta.url), 'utf8'));
  assert.ok(exercises.length >= 500);
  assert.equal(new Set(exercises.map(item => item.id)).size, exercises.length);
  assert.ok(exercises.every(item => item.name && item.primaryMuscles.length && item.instructions.length));
});

test('optional repetition progression requires two recent successful sessions at a consistent load', () => {
  const date = new Date(2026, 10, 26, 12);
  const log = { day: '2026-11-22', plan: '', weightUnit: 'kg', confirmedSets: { row: [0, 1] }, repetitions: { row: ['8', '9'] }, weights: { row: ['10', '10'] } };
  const next = { ...log, day: '2026-11-25' };
  assert.equal(nextRepetitionTarget([log, next], 'row', 8, date), 9);
  assert.equal(nextRepetitionTarget([log, { ...next, fatigue: 'fatigueHigh' }], 'row', 8, date), 8);
  assert.equal(nextRepetitionTarget([log, { ...next, effort: { row: 'workoutEffortHard' } }], 'row', 8, date), 8);
  assert.equal(nextRepetitionTarget([log, { ...next, weightUnit: 'lb' }], 'row', 8, date), 8);
  assert.equal(nextRepetitionTarget([log, { ...next, repetitions: { row: ['8', '7'] } }], 'row', 8, date), 8);
  assert.equal(nextRepetitionTarget([log], 'row', 8, date), 8);
  assert.equal(nextRepetitionTarget([log, next], 'row', 8, new Date(2026, 11, 20, 12)), 8);
});

test('in-session exercise substitutions survive reload without losing recorded sets', () => {
  const candidate = { ...profile, goals: ['build'], equipment: ['dumbbells'], experience: 'beginner' };
  const plan = getWorkout(candidate);
  const initial = { ...model.emptyJournal, profile: candidate, activeWorkout: {
    day: '2026-11-25', plan: JSON.stringify(plan), completed: ['squat'], repetitions: { squat: ['8', '8'] },
  } };
  assert.equal(replaceActiveWorkoutExercise(initial, 'dumbbellPress', 'barbellSquat'), initial);
  const changed = JSON.parse(JSON.stringify(replaceActiveWorkoutExercise(initial, 'dumbbellPress', 'pushup')));
  assert.ok(savedWorkoutPlan(changed).exercises.includes('pushup'));
  assert.deepEqual(changed.activeWorkout.repetitions.squat, ['8', '8']);
  assert.ok(savedWorkoutPlan(replaceActiveWorkoutExercise(changed, 'pushup', 'dumbbellPress')).exercises.includes('dumbbellPress'));
  changed.activeWorkout.repetitions.pushup = ['5'];
  assert.equal(replaceActiveWorkoutExercise(changed, 'pushup', 'dumbbellPress'), changed);
  assert.equal(savedWorkoutPlan({ ...changed, profile: { ...candidate, injuries: ['shoulders'], injuryStatus: 'current' } }), undefined);
});

test('moving a replaced exercise preserves progress, focus and the archived order', () => {
  const candidate = { ...profile, goals: ['build'], equipment: ['dumbbells'], experience: 'beginner' };
  const plan = getWorkout(candidate);
  const journal = { ...model.emptyJournal, profile: candidate, activeWorkout: {
    day: '2026-11-25', plan: JSON.stringify(plan), completed: ['squat'], repetitions: { squat: ['8', '8'] },
  } };
  assert.equal(moveActiveWorkoutExercise(journal, 'squat', -1), journal);
  const replaced = replaceActiveWorkoutExercise(journal, 'dumbbellPress', 'pushup');
  const moved = JSON.parse(JSON.stringify(moveActiveWorkoutExercise(replaced, 'pushup', -1)));
  assert.equal(resumableWorkout(moved).exerciseIndex, 0);
  assert.deepEqual(savedWorkoutPlan(moved).exercises, ['pushup', 'squat', 'row']);
  assert.deepEqual(moved.activeWorkout.repetitions.squat, ['8', '8']);
  moved.activeWorkout.completed = ['pushup', 'squat', 'row'];
  assert.deepEqual(JSON.parse(finishSavedWorkout(moved).workoutHistory[0].plan).exercises, ['pushup', 'squat', 'row']);
  moved.activeWorkout.exerciseOrder = [0, 0, 2];
  assert.equal(resumableWorkout(moved), undefined);
});

test('recent confirmed work changes exercise order without prescribing more weight', () => {
  const date = new Date(2026, 10, 25, 12);
  const candidate = { ...profile, goals: ['build'], equipment: ['dumbbells'], experience: 'beginner' };
  const initial = { ...model.emptyJournal, profile: candidate };
  assert.equal(getJournalWorkout(initial, date).exercises[0], 'squat');
  const log = { day: '2026-11-24', plan: '', confirmedSets: { squat: [0] }, repetitions: { squat: ['10', '20'] } };
  assert.equal(recentTrainingLoad([log], date).get('legs'), 5);
  const trained = { ...initial, workoutHistory: [log] };
  const ordered = getJournalWorkout(trained, date);
  assert.equal(ordered.exercises.at(-1), 'squat');
  assert.equal(ordered.sets, getJournalWorkout(initial, date).sets);
  assert.equal(recentTrainingLoad([{ ...log, day: '2026-11-12' }], date).size, 0);
  const active = { ...trained, activeWorkout: { day: '2026-11-25', plan: JSON.stringify(ordered), completed: [], exerciseIndex: 1, restUntil: 1234 } };
  const reloaded = JSON.parse(JSON.stringify(active));
  assert.equal(resumableWorkout(reloaded).restUntil, 1234);
  assert.equal(resumableWorkout(reloaded).exerciseIndex, 1);
});

test('selected split uses equipment, duration, exclusions and exercise preference', () => {
  const monday = new Date(2026, 10, 23, 12);
  const wednesday = new Date(2026, 10, 25, 12);
  const friday = new Date(2026, 10, 27, 12);
  const journal = { ...model.emptyJournal, profile: { ...profile, trainingSplit: 'splitPushPullLegs',
    days: '3', minutes: '35', equipment: ['dumbbells'], experience: 'beginner', location: 'homeGym' } };
  assert.equal(getJournalWorkout(journal, monday).title, 'splitPushDay');
  const customDays = { ...journal, profile: { ...journal.profile, trainingWeekdays: ['workoutWed', 'workoutFri'] } };
  assert.equal(scheduled(monday, customDays.profile), false);
  assert.equal(scheduled(wednesday, customDays.profile), true);
  assert.equal(getJournalWorkout(customDays, wednesday).title, 'splitPushDay');
  const pull = getJournalWorkout(journal, wednesday);
  assert.equal(pull.title, 'splitPullDay');
  assert.deepEqual(pull.exercises, ['row', 'dumbbellCurl', 'deadBug']);
  assert.equal(getJournalWorkout({ ...journal, profile: { ...journal.profile, equipment: [] } }, wednesday), undefined);
  const legs = getJournalWorkout({ ...journal, profile: { ...journal.profile, minutes: '12', 'exercisePreference:calfRaise': 'exercisePrefer' } }, friday);
  assert.equal(legs.title, 'splitLegDay');
  assert.deepEqual(legs.exercises, ['calfRaise']);
  assert.ok(getJournalWorkout({ ...journal, profile: { ...journal.profile, 'exercisePreference:dumbbellPress': 'exercisePrefer' } }, monday).exercises.includes('dumbbellPress'));
  assert.ok(!getJournalWorkout({ ...journal, profile: { ...journal.profile, 'exercisePreference:pushup': 'exerciseExclude' } }, monday).exercises.includes('pushup'));
  const fresh = { ...journal, profile: { ...journal.profile, trainingSplit: 'splitFreshMuscles' } };
  assert.ok(getJournalWorkout(fresh, monday).exercises.includes('squat'));
  const trained = { ...fresh, workoutHistory: [{ day: '2026-11-22', plan: '', confirmedSets: { squat: [0] }, repetitions: { squat: ['20'] } }] };
  assert.ok(!getJournalWorkout(trained, monday).exercises.includes('squat'));
  const persisted = { ...journal, activeWorkout: { day: '2026-11-25', plan: JSON.stringify(pull), completed: [] } };
  assert.deepEqual(savedWorkoutPlan(JSON.parse(JSON.stringify(persisted))), pull);
});

test('illustrated generator varies across 30 profiles and respects rooms, splits, schedules and restrictions', t => {
  const manifest = JSON.parse(readFileSync(new URL('../assets/repdb/manifest.json', import.meta.url)));
  assert.equal(manifest.exercises.length, 708);
  assert.ok(importedExerciseRows.length >= 650);
  assert.ok(importedExerciseRecords.length >= 500);
  assert.equal(manifest.missing.length, 0);
  const media = new Map(manifest.exercises.map(row => ['repdb:' + row.id, row]));
  const allEquipment = [...importedEquipment, 'rack', 'adjustable_bench'];
  const largestRoom = { ...model.emptyJournal, profile: { ...profile, experience: 'advanced' },
    trainingRooms: [{ id: 'all', name: 'All equipment', equipment: allEquipment, loadsKg: [] }], activeTrainingRoomId: 'all' };
  const availableRecords = importedExerciseRecords.filter(record => !exerciseMediaBlocksGeneration(record.id));
  assert.equal(availableRecords.filter(record => record.id.startsWith('repdb:')).length, 562);
  assert.ok(availableRecords.some(record => record.id.startsWith('gymvisual:')));
  for (const record of importedExerciseRecords.filter(record => exerciseMediaBlocksGeneration(record.id))) {
    assert.equal(isCatalogueExerciseCompatible(largestRoom, record), false, record.id);
  }
  for (const record of availableRecords) {
    assert.ok(isCatalogueExerciseCompatible(largestRoom, record), record.id);
    if (record.id.startsWith('gymvisual:')) {
      const source = record.id.split(':')[1];
      for (const phase of ['start', 'end']) {
        const buffer = readFileSync(new URL(`../assets/gym-visual/stills/${source}/${phase}.webp`, import.meta.url));
        assert.equal(buffer.toString('ascii', 8, 12), 'WEBP', record.id);
      }
    } else {
      assert.ok(Object.values(media.get(record.id).media).some(file => file.file), record.id);
      assert.equal(Object.keys(media.get(record.id).duplicateMediaOwners).length, 0, record.id);
    }
    const user = { ...largestRoom, profile: { ...largestRoom.profile, [`exercisePreference:${record.id}`]: 'exercisePrefer' },
      recoveryOverrides: Object.fromEntries(catalogueGroups.map(group => [group, { day: '2026-11-23', percent: group === record.target ? 100 : 20 }])) };
    assert.deepEqual(buildCatalogueSession(user, new Date(2026, 10, 23, 12), 12, 0, 'splitCatalogue').exercises, [record.id]);
  }
  const seen = new Set();
  const plans = new Set();
  const volume = new Set();
  let generated = 0;
  for (let index = 0; index < 30; index++) {
    const equipment = [[], ['dumbbell', 'flat_bench'], ['barbell', 'rack', 'flat_bench'], allEquipment, ['resistance_band']][index % 5];
    const location = equipment.length > 2 ? 'gym' : 'homeGym';
    const split = ['splitCatalogue', 'splitFullBody', 'splitUpperLower', 'splitPushPullLegs'][index % 4];
    const restricted = index === 14 || index === 29;
    const user = { ...largestRoom, profile: { ...profile, location, trainingSplit: split,
      experience: ['beginner', 'intermediate', 'advanced'][index % 3],
      goals: [['strength'], ['build'], ['endurance']][Math.floor(index / 5) % 3],
      days: String([1, 2, 3, 4, 5, 6][index % 6]), minutes: String([12, 20, 30, 40, 50][Math.floor(index / 3) % 5]),
      ...(restricted ? { injuries: ['knees'], injuryStatus: 'current' } : {}) },
    trainingRooms: [{ id: 'all', name: location, equipment, loadsKg: [8, 10, 10.25] }] };
    let profilePlans = 0;
    for (let offset = 0; offset < 28; offset++) {
      const date = new Date(2026, 10, 23 + offset, 12);
      const plan = getJournalWorkout(user, date);
      if (restricted) {
        assert.ok(!plan?.exercises.some(id => id.includes(':')));
        continue;
      }
      if (!scheduled(date, user.profile)) assert.equal(plan, undefined);
      if (!plan) continue;
      generated++;
      profilePlans++;
      plans.add(plan.exercises.join());
      volume.add(plan.sets * plan.exercises.length);
      assert.equal(new Set(plan.exercises).size, plan.exercises.length);
      for (const id of plan.exercises) {
        const record = exerciseRecord(id);
        assert.ok(record.requiredEquipment.every(item => equipment.includes(item)), id);
        seen.add(id);
      }
    }
    if (!restricted) assert.ok(profilePlans > 0, `Profile ${index}`);
  }
  assert.ok(seen.size >= 80);
  assert.ok(volume.size >= 5);
  t.diagnostic(`30 profiles, ${generated} sessions, ${plans.size} unique sequences, ${seen.size} distinct exercises, ${volume.size} set volumes, ${availableRecords.length} generable records`);
});

test('reviewed replacement media restore both movements without invalidating an active plan', () => {
  const date = new Date(2026, 10, 23, 12);
  const exercise = 'repdb:bench-press';
  const journal = { ...model.emptyJournal, profile: { ...profile, experience: 'advanced', trainingSplit: 'splitCatalogue',
    goals: ['strength'], minutes: '12', [`exercisePreference:${exercise}`]: 'exercisePrefer', trainingWeekdays: ['workoutMon'] },
  trainingRooms: [{ id: 'room', name: 'Gym', equipment: ['barbell', 'rack', 'flat_bench'], loadsKg: [] }], activeTrainingRoomId: 'room',
  recoveryOverrides: Object.fromEntries(catalogueGroups.map(group => [group, { day: '2026-11-23', percent: group === 'chest' ? 100 : 20 }])) };
  const oldPlan = buildCatalogueSession(journal, date, 12, 0, 'splitCatalogue', true);
  assert.ok(oldPlan.exercises.includes(exercise));
  assert.ok(getJournalWorkout(journal, date)?.exercises.includes(exercise));
  assert.equal(exerciseMediaBlocksGeneration('repdb:goblet-squat'), false);
  const active = { ...journal, activeWorkout: { day: '2026-11-23', plan: JSON.stringify(oldPlan), completed: [] } };
  assert.deepEqual(savedWorkoutPlan(active), oldPlan);
});

test('confirmed Gym visual media cover unique exercise IDs and exist offline with attribution', () => {
  const directory = new URL('../assets/gym-visual/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', directory)));
  const visualReview = JSON.parse(readFileSync(new URL('../src/fit/gym-visual-visual-review.json', import.meta.url)));
  assert.equal(manifest.catalogue, 562);
  assert.equal(manifest.attribution, '© Gym visual — https://gymvisual.com/');
  assert.equal(manifest.files.length, manifest.counts.exact);
  assert.equal(manifest.revision, visualReview.revision);
  assert.equal(Object.keys(visualReview.cases).length, 204);
  assert.deepEqual(manifest.counts, { exact: 227, rejected: 142, missing: 181, uncertain: 12 });
  assert.ok(manifest.files.some(item => item.id === 'repdb:balance-dome-squat' && item.sourceId === '1705'));
  assert.ok(manifest.files.some(item => item.id === 'repdb:banded-seated-hip-abduction' && item.sourceId === '3006'));
  assert.ok(manifest.files.some(item => item.id === 'repdb:medicine-ball-slam' && item.sourceId === '1354'));
  const decisions = new Map(manifest.decisions.map(item => [item.id, item]));
  for (const [id, result] of Object.entries(visualReview.cases)) {
    const decision = decisions.get(id);
    assert.ok(result.note && result.candidates.length, id);
    if (result.status === 'confirmed') {
      assert.equal(decision.verification, 'visual-gif', id);
      assert.equal(decision.source, result.source, id);
    } else {
      assert.equal(decision.status, result.status, id);
      assert.ok(!manifest.files.some(item => item.id === id), id);
    }
  }
  assert.equal(new Set(manifest.files.map(item => item.id)).size, manifest.files.length);
  assert.equal(new Set(manifest.files.map(item => item.sourceId)).size, manifest.files.length);
  const available = new Set(importedExerciseRecords.map(row => row.id));
  const registry = readFileSync(new URL('../src/fit/gym-visual-media.generated.ts', import.meta.url), 'utf8');
  for (const item of manifest.files) {
    assert.ok(available.has(item.id), item.id);
    assert.ok(registry.includes(item.gif) && registry.includes(item.still), item.id);
    assert.equal(item.loop, 0);
    assert.ok(item.frames > 1);
    const gif = readFileSync(new URL(item.gif, directory));
    const still = readFileSync(new URL(item.still, directory));
    assert.equal(gif.toString('ascii', 0, 3), 'GIF');
    assert.equal(still.readUInt16BE(0), 0xffd8);
    assert.equal(gif.length + still.length, item.bytes);
  }
});

test('Gym visual and additional legacy entries render three languages and glossary metadata', () => {
  assert.ok(importedExerciseRows.filter(row => row.sourceId).length >= 1300);
  assert.equal(new Set(importedExerciseRows.map(row => row.id)).size, importedExerciseRows.length);
  for (const row of importedExerciseRows) {
    for (const language of ['en', 'fr', 'es']) {
      const locale = language === 'es' ? 'es-419' : language;
      const presentation = exercisePresentation(row.id, locale);
      assert.equal(presentation?.locale, language, row.id);
      assert.ok(presentation.name && presentation.instructions.length > 0, row.id);
      assert.ok(![presentation.name, ...presentation.instructions, ...presentation.tips].join(' ').includes('▁'), row.id);
      assert.equal(presentation.tips.length, (language === 'es' ? row.tipsEs : row.tips).length, row.id);
      assert.ok(exerciseDetails(row.id, locale).equipment, row.id);
      for (const id of [row.equipment ?? 'bodyweight', row.level, row.category, ...row.primary, ...row.secondary]) {
        assert.ok(exerciseTerm(id, language), id);
      }
    }
  }
});

test('recovery responds to time, load and effort, while prescriptions increase, maintain or reduce', t => {
  const date = new Date(2026, 10, 25, 12);
  const record = importedExerciseRecords.find(row => !row.timed && row.requiredEquipment.join() === 'dumbbell' && row.secondary.length);
  const id = record.id;
  const log = (day, reps, weight, effort) => ({ day, plan: '', weightUnit: 'kg', confirmedSets: { [id]: [0, 1] },
    repetitions: { [id]: [reps, reps] }, weights: { [id]: [weight, weight] }, effort: { [id]: effort } });
  const easy = log('2026-11-24', '10', '10', 'workoutEffortEasy');
  const hard = log('2026-11-24', '10', '10', 'workoutEffortHard');
  const user = { ...model.emptyJournal, profile: { ...profile, experience: 'advanced', goals: ['strength'] },
    activeTrainingRoomId: 'home', trainingRooms: [{ id: 'home', name: 'Home', equipment: ['dumbbell'], loadsKg: [8, 10, 10.25] }] };
  const easyRecovery = recoveryByGroup({ ...user, workoutHistory: [easy] }, date);
  const hardRecovery = recoveryByGroup({ ...user, workoutHistory: [hard] }, date);
  assert.ok(hardRecovery.get(record.target) < easyRecovery.get(record.target));
  assert.ok(hardRecovery.get(record.secondary[0]) < 100);
  const later = recoveryByGroup({ ...user, workoutHistory: [hard] }, new Date(2026, 10, 28, 12)).get(record.target);
  assert.ok(later > hardRecovery.get(record.target));
  const recovered = { ...user, recoveryOverrides: { [record.target]: { day: '2026-11-25', percent: 90 } } };
  assert.equal(recommendTrainingLoad({ ...recovered, workoutHistory: [easy] }, id, 10, date), 10);
  assert.equal(recommendTrainingLoad({ ...recovered, workoutHistory: [{ ...easy, day: '2026-11-21' }, easy] }, id, 10, date), 10.25);
  assert.equal(recommendTrainingLoad({ ...recovered, workoutHistory: [log(easy.day, '7', '10', 'workoutEffortHard')] }, id, 10, date), 8);
  assert.equal(recommendTrainingLoad(recovered, id, 10, date), undefined);
  assert.equal(recoveryByGroup(recovered, date).get(record.target), 90);
  const healthy = buildCatalogueSession(user, date, 30, 0, 'splitFullBody');
  const fatigued = buildCatalogueSession({ ...user, workoutHistory: [{ ...hard, fatigue: 'fatigueHigh' }] }, date, 30, 0, 'splitFullBody');
  assert.equal(healthy.sets, 3);
  assert.equal(fatigued.sets, 2);
  t.diagnostic(`Estimated primary recovery: ${easyRecovery.get(record.target)}% after easy effort, ${hardRecovery.get(record.target)}% after hard effort, ${later}% three days later`);
});

test('five weeks of logs trigger a bounded recovery week and allow later progression', t => {
  const record = importedExerciseRecords.find(row => !row.timed && row.requiredEquipment.join() === 'dumbbell');
  const id = record.id;
  const day = index => new Date(2026, 10, 2 + index, 12);
  const log = (index, weight, reps, fatigue, effort) => ({
    day: model.dayKey(day(index)), plan: '', weightUnit: 'kg', confirmedSets: { [id]: [0, 1] },
    repetitions: { [id]: [reps, reps] }, weights: { [id]: [weight, weight] }, fatigue, effort: { [id]: effort },
  });
  const easy = 'workoutEffortEasy';
  const hard = 'workoutEffortHard';
  const history = [
    log(0, '10', '6', 'fatigueLow', easy), log(3, '10', '6', 'fatigueLow', easy), log(7, '10.25', '6', 'fatigueLow', easy),
    log(8, '10.25', '5', 'fatigueHigh', hard), log(10, '10.25', '5', 'fatigueHigh', hard),
    log(14, '10', '6', 'fatigueLow', easy), log(17, '10', '6', 'fatigueLow', easy),
    log(21, '10.25', '6', 'fatigueLow', easy), log(24, '10.25', '6', 'fatigueLow', easy),
  ];
  const base = { ...model.emptyJournal, profile: { ...profile, trainingSplit: 'splitCatalogue', experience: 'advanced', goals: ['strength'],
    minutes: '35', trainingWeekdays: ['workoutMon', 'workoutThu'] },
  trainingRooms: [{ id: 'gym', name: 'Gym', equipment: ['dumbbell'], loadsKg: [10, 10.25, 10.5] }], activeTrainingRoomId: 'gym' };
  const at = index => ({ ...base, workoutHistory: history.filter(item => item.day < model.dayKey(day(index))) });
  assert.equal(recommendTrainingLoad(at(7), id, 6, day(7)), 10.25);
  assert.equal(recommendTrainingLoad(at(14), id, 6, day(14)), 10);
  assert.equal(isRecoveryWeek(at(14), day(14)), true);
  assert.equal(isRecoveryWeek(at(18), day(18)), true);
  assert.equal(isRecoveryWeek(at(21), day(21)), false);
  assert.equal(getJournalWorkout(at(14), day(14)).title, 'catalogueRecoveryWeek');
  assert.equal(getJournalWorkout(at(14), day(14)).sets, 2);
  assert.equal(getJournalWorkout(at(21), day(21)).sets, 3);
  assert.equal(getJournalWorkout(at(15), day(15)), undefined);
  assert.equal(recommendTrainingLoad(at(18), id, 6, day(18)), 10);
  assert.equal(recommendTrainingLoad(at(28), id, 6, day(28)), 10.5);
  assert.ok(recoveryByGroup(at(13), day(13)).get(record.target) > recoveryByGroup(at(11), day(11)).get(record.target));
  assert.notDeepEqual(getJournalWorkout(at(14), day(14)).exercises, getJournalWorkout(at(21), day(21)).exercises);
  t.diagnostic('5 weeks: 10 → 10.25 → 10 → 10.5 kg; 3 → 2 → 3 sets; unscheduled day remains off');
});

test('catalogue workout edits persist across reload and retain recorded data', () => {
  const date = new Date(2026, 10, 23, 12);
  const user = { ...model.emptyJournal, profile: { ...profile, experience: 'advanced', trainingSplit: 'splitCatalogue', days: '3', minutes: '20' } };
  const plan = getJournalWorkout(user, date);
  const candidate = importedExerciseRecords.find(record => !plan.exercises.includes(record.id) && !record.requiredEquipment.length);
  const original = { ...user, activeWorkout: { day: '2026-11-23', plan: JSON.stringify(plan), completed: [], elapsedMs: 15000, draft: true } };
  const added = editActiveWorkoutExercise(original, candidate.id, 'add');
  const reloaded = JSON.parse(JSON.stringify(added));
  assert.equal(savedWorkoutPlan(reloaded).exercises.at(-1), candidate.id);
  const reordered = moveActiveWorkoutExercise(reloaded, candidate.id, -1);
  assert.equal(savedWorkoutPlan(reordered).exercises.at(-2), candidate.id);
  const originalTarget = savedWorkoutPlan(reordered).exercises.find(id => activeWorkoutAlternatives(reordered, id).length);
  const alternative = activeWorkoutAlternatives(reordered, originalTarget)[0];
  const replaced = replaceActiveWorkoutExercise(reordered, originalTarget, alternative);
  assert.ok(savedWorkoutPlan(replaced).exercises.includes(alternative));
  const toRemove = savedWorkoutPlan(replaced).exercises.find(id => id !== candidate.id);
  const removed = editActiveWorkoutExercise(replaced, toRemove, 'remove');
  const amended = savedWorkoutPlan(removed);
  assert.ok(!amended.exercises.includes(toRemove));
  assert.equal(toggleWorkoutSet(removed, amended.exercises[0], 0, 90000), removed);
  assert.equal(removed.activeWorkout.runningSince, undefined);
  let withData = beginPreparedWorkout(removed, 100000);
  assert.equal(withData.activeWorkout.runningSince, 100000);
  for (const id of amended.exercises) {
    const field = exerciseRecord(id).timed ? 'seconds' : 'repetitions';
    const count = amended.sets;
    withData = { ...withData, activeWorkout: { ...withData.activeWorkout, [field]: { ...withData.activeWorkout[field],
      [id]: Array(count).fill(field === 'seconds' ? '20' : '10') } } };
    for (let index = 0; index < count; index++) withData = toggleWorkoutSet(withData, id, index, 120000);
  }
  assert.equal(editActiveWorkoutExercise(withData, candidate.id, 'remove'), withData);
  assert.ok(withData.activeWorkout.restUntil > 120000);
  const finalized = finishSavedWorkout(withData, 145000);
  assert.equal(finalized.workoutHistory[0].durationSeconds, 60);
  assert.deepEqual(JSON.parse(finalized.workoutHistory[0].plan).exercises, amended.exercises);
  assert.equal(workoutSetSummary(finalized.workoutHistory[0]).sets, amended.exercises.length * amended.sets);
});

test('USDA generic foods are searchable in three languages and scale without a network', () => {
  for (const [term, locale, label] of [['banana', 'en', 'Banana'], ['banane', 'fr', 'Banane'], ['platano', 'es-419', 'Plátano']]) {
    const [banana] = searchGenericFoods(term, locale);
    assert.equal(banana.id, '173944');
    assert.ok(banana.name.startsWith(label));
    assert.deepEqual(portion(banana.per100, 120), { calories: 106.8, protein: 1.31, carbs: 27.41, fat: 0.4, fiber: 3.12, sugar: 14.68, sodium: 1.2 });
  }
  assert.equal(searchGenericFoods('poulet roti', 'fr')[0].id, '171477');
  assert.equal(searchGenericFoods('haricots noirs', 'fr')[0].id, '173735');
  assert.equal(searchGenericFoods('manzana', 'es-419')[0].id, '171688');
  assert.equal(searchGenericFoods('thon', 'fr')[0].id, '173709');
  assert.equal(searchGenericFoods('sandia', 'es-419')[0].id, '167765');
  assert.equal(searchGenericFoods('buckwheat', 'en')[0].id, '170686');
  assert.deepEqual(searchGenericFoods('unknown food product', 'en'), []);
});

test('workout requires real repetitions and persists each confirmed set', () => {
  const candidate = { ...profile, goals: ['mobility'], experience: 'beginner' };
  const workout = getWorkout(candidate);
  const journal = { ...model.emptyJournal, profile: candidate, activeWorkout: {
    day: '2026-11-25', plan: JSON.stringify(workout), completed: ['walking'], repetitions: { deadBug: ['8', ''] },
  } };
  assert.equal(toggleWorkoutSet(journal, 'deadBug', 1), journal);
  assert.equal(toggleWorkoutSet(journal, 'deadBug', 99), journal);
  const first = toggleWorkoutSet(journal, 'deadBug', 0, 1000);
  assert.equal(first.activeWorkout.restUntil, 46000);
  assert.equal(toggleWorkoutSet(journal, 'deadBug', 1, 1000), journal);
  assert.deepEqual(first.activeWorkout.confirmedSets.deadBug, [0]);
  assert.equal(finishSavedWorkout(first), first);
  const reloaded = JSON.parse(JSON.stringify(first));
  reloaded.activeWorkout.repetitions.deadBug[1] = '6';
  reloaded.activeWorkout.weights = { deadBug: ['5'] };
  const both = toggleWorkoutSet(reloaded, 'deadBug', 1);
  const [log] = finishSavedWorkout(both).workoutHistory;
  assert.deepEqual(log.confirmedSets.deadBug, [0, 1]);
  assert.deepEqual(workoutSetSummary(log), { sets: 2, repetitions: 14, knownVolume: 40, weightedSets: 1 });
  const expanded = resizeWorkoutSets(both, 'deadBug', 1);
  assert.equal(expanded.activeWorkout.setCounts.deadBug, 3);
  assert.equal(finishSavedWorkout(expanded), expanded);
  assert.equal(finishSavedWorkout(resizeWorkoutSets(expanded, 'deadBug', -1)).workouts.length, 1);
  assert.equal(finishSavedWorkout(toggleWorkoutSet(both, 'deadBug', 0)).workouts.length, 0);
});

test('coach reads remaining targets and recorded workout days locally', () => {
  const today = new Date(2026, 10, 25, 12);
  const journal = { ...model.emptyJournal, profile, targets: { calories: 2000, protein: 150 },
    foods: [{ day: '2026-11-25', calories: 500, protein: 35, carbs: 50, fat: 10 },
      { day: '2026-11-24', calories: 900, protein: 70, carbs: 90, fat: 20 }],
    workouts: ['2026-11-24', '2026-11-17', '2026-11-26'],
  };
  assert.deepEqual(coachFact('Combien de protéines me reste-t-il ?', journal, today), { key: 'coachRemainingProtein', amount: 115 });
  assert.deepEqual(coachFact('¿Cuántas calorías me quedan?', journal, today), { key: 'coachRemainingCalories', amount: 1500 });
  assert.deepEqual(coachFact('How many workouts this week?', journal, today), { key: 'coachLoggedWorkouts', amount: 1 });
  assert.equal(coachFact('Chest pain, how many calories are left?', journal, today), undefined);
  assert.equal(coachFact('How many proteins are left?', model.emptyJournal, today).key, 'coachTargetsMissing');
});

test('injury follow-up is conditional and explicit none clears stale details', () => {
  const injuries = model.steps.find(step => step.id === 'injuries');
  const followUp = model.steps.find(step => step.id === 'injuryStatus');
  const injured = { ...profile, injuries: ['knees'], injuryStatus: 'current', movement: 'squat' };
  assert.equal(model.showsProfileStep(followUp, injured), true);
  const cleared = model.toggleChoice(injured, injuries, 'none');
  assert.equal(model.showsProfileStep(followUp, cleared), false);
  assert.equal(cleared.movement, '');
  assert.equal(cleared.injuryStatus, '');
  assert.equal(model.safety({ ...injured, injuries: ['none'] }), 'standard');
  assert.equal(model.safety(model.toggleChoice(injured, injuries, 'private')), 'adapted');
});

test('seven-day schedules use goals, experience, equipment, availability and injury boundaries', () => {
  const base = { ...profile, experience: 'beginner', location: 'homeGym', days: '3', minutes: '30' };
  const dates = Array.from({ length: 7 }, (_, offset) => new Date(2026, 10, 23 + offset, 12));
  const plans = changes => {
    const candidate = { ...base, ...changes };
    return dates.flatMap(date => scheduled(date, candidate) ? [getWorkout(candidate, undefined, date)] : []);
  };
  assert.ok(plans({ goals: ['lose'] }).some(plan => plan.exercises.includes('pushup')));
  assert.ok(plans({ goals: ['build'], location: 'gym', equipment: ['machines'] }).every(plan => plan.exercises.includes('machineRow')));
  assert.ok(plans({ goals: ['strength'], experience: 'intermediate' }).every(plan => plan.reps === 10));
  const advanced = plans({ goals: ['strength'], experience: 'advanced', days: '5', equipment: ['dumbbells'] });
  assert.equal(advanced.length, 5);
  assert.deepEqual([...new Set(advanced.map(plan => plan.title))], ['upperWorkout', 'lowerWorkout']);
  assert.ok(plans({ goals: ['build'], equipment: ['dumbbells'] }).every(plan => plan.exercises.includes('row')));
  assert.ok(plans({ goals: ['endurance'] }).every(plan => plan.exercises.join() === 'walking'));
  assert.ok(plans({ goals: ['lose'], minutes: '20' }).every(plan => plan.minutes <= 20));
  assert.ok(plans({ injuries: ['knees'], injuryStatus: 'current' }).every(plan => plan === undefined));
  assert.equal(plans({ days: '3' }).length, 3);
  assert.ok(plans({ experience: 'beginner', minutes: '10', goals: ['build'] }).every(plan => plan.exercises.length === 1));
  const dated = getWorkout({ ...base, goals: ['lose'] }, undefined, dates[2]);
  const journal = { ...model.emptyJournal, profile: { ...base, goals: ['lose'] }, activeWorkout: {
    day: '2026-11-25', plan: JSON.stringify(dated), completed: dated.exercises,
    repetitions: { squat: ['6', '5'] },
  } };
  assert.equal(resumableWorkout(journal), journal.activeWorkout);
  const completed = finishSavedWorkout(journal);
  assert.deepEqual(completed.workouts, ['2026-11-25']);
  assert.deepEqual(completed.workoutHistory[0].repetitions.squat, ['6', '5']);
});

test('weekly plan uses existing profile goals, manual overrides and locale', () => {
  const journal = { ...model.emptyJournal, profile: { ...profile, preferences: 'balanced' } };
  const baseline = weeklyPlanRequest(journal, 'fr', 4).request;
  assert.equal(baseline.targets.calories, 2136);
  const gain = weeklyPlanRequest({ ...journal, profile: { ...journal.profile, goals: ['build'] } }, 'fr', 5).request;
  assert.ok(gain.targets.calories > baseline.targets.calories);
  const conflictingWeight = weeklyPlanRequest({ ...journal, profile: { ...journal.profile, goals: ['build'], targetWeight: '75' } }, 'fr', 4).request;
  assert.equal(conflictingWeight.targets.calories, baseline.targets.calories);
  const heavier = { ...journal, profile: { ...journal.profile, weight: '90' } };
  const loss = weeklyPlanRequest({ ...heavier, profile: { ...heavier.profile, goals: ['lose'] } }, 'en', 6).request;
  assert.ok(loss.targets.calories < weeklyPlanRequest(heavier, 'en', 6).request.targets.calories);
  assert.ok(mealPlanInput(loss));
  const imperial = weeklyPlanRequest({ ...journal, profile: {
    ...journal.profile, measurements: 'imperial', weight: '176.37', height: '5', inches: '10.87',
  } }, 'en', 4).request;
  assert.ok(Math.abs(imperial.targets.calories - baseline.targets.calories) <= 1);
  assert.equal(sameWeeklyPlanRequest(gain, baseline), false);
  const override = { calories: 2000, protein: 150, carbs: 215, fat: 60 };
  const custom = weeklyPlanRequest({ ...journal, targets: override }, 'es-419', 3).request;
  assert.deepEqual(mealPlanInput(custom), {
    daily_calories: 2000, protein_g: 150, carbohydrates_g: 215, fat_g: 60, meals_per_day: 3, language: 'es-419',
  });
  assert.equal(weeklyPlanRequest({ ...journal, targets: { ...override, carbs: 10 } }, 'en', 6).error, 'weeklyPlanTargetsNeeded');
  assert.equal(weeklyPlanRequest({ ...journal, profile: { ...journal.profile, allergy: 'peanuts' } }, 'en', 6).error, 'weeklyPlanRestrictions');
  assert.equal(weeklyPlanRequest({ ...journal, profile: { ...journal.profile, allergy: ['peanuts'] } }, 'en', 6).error, 'weeklyPlanRestrictions');
  assert.equal(weeklyPlanRequest({ ...journal, profile: { ...journal.profile, preferences: 'vegan' } }, 'en', 6).error, 'weeklyPlanRestrictions');
  assert.equal(weeklyPlanRequest({ ...journal, profile: { ...journal.profile, preferences: 'private' } }, 'en', 6).error, 'weeklyPlanRestrictions');
  assert.equal(weeklyPlanRequest({ ...journal, targets: override, profile: { ...journal.profile, medical: ['cardiac'] } }, 'en', 6).error, 'weeklyPlanScreening');
});

test('meal-plan proxy validates seven complete days and the 5% daily tolerance', async () => {
  const request = mealPlanInput({ locale: 'fr', mealsPerDay: 4, targets: { calories: 2000, protein: 150, carbs: 215, fat: 60 } });
  assert.equal(mealPlanInput({ locale: 'fr', mealsPerDay: 2, targets: {} }), undefined);
  const meal = { name: 'Test fixture', instructions: ['Test step'], ingredients: [{ name: 'Test ingredient', grams: 50 }],
    nutrition: { calories: 500, protein_g: 37.5, carbohydrates_g: 53.75, fat_g: 15 } };
  const payload = { plan: { days: Array.from({ length: 7 }, () => ({ meals: Array.from({ length: 4 }, () => structuredClone(meal)) })) },
    grocery_list: { unusable: true } };
  const result = await generateMealPlan(request, 'fixture-key', async (url, options) => {
    assert.equal(new URL(url).pathname, '/api/meal-plan');
    assert.equal(options.headers.Authorization, 'Bearer fixture-key');
    assert.equal(options.redirect, 'manual');
    assert.deepEqual(JSON.parse(options.body), request);
    return Response.json(payload);
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.days.length, 7);
  assert.deepEqual(result.body.days[0].totals, { calories: 2000, protein: 150, carbs: 215, fat: 60 });
  assert.deepEqual(Object.keys(result.body), ['days']);
  assert.deepEqual(result.body.days[0].meals[0].ingredients, meal.ingredients);
  assert.deepEqual(result.body.days[0].meals[0].instructions, meal.instructions);
  assert.deepEqual(normalizeMealPlan({ plan: payload.plan }, request), result.body);
  const journal = {
    ...model.emptyJournal,
    profile: { ...profile, preferences: 'balanced' },
    targets: { calories: 2000, protein: 150, carbs: 215, fat: 60 },
  };
  const saved = {
    request: weeklyPlanRequest(journal, 'fr', 4).request,
    plan: result.body,
    createdAt: '2026-11-25T00:00:00Z',
  };
  assert.deepEqual(validateWeeklyPlan(result.body, saved.request), result.body);
  assert.deepEqual(validateWeeklyPlan({ ...result.body, grocery: [{ name: 'old', grams: 1 }] }, saved.request), result.body);
  assert.throws(() => validateWeeklyPlan({ days: [] }, saved.request), /weeklyPlanInvalid/);
  const inconsistent = structuredClone(result.body);
  inconsistent.days[0].meals[0].nutrition.calories = 0;
  assert.throws(() => validateWeeklyPlan(inconsistent, saved.request), /weeklyPlanInvalid/);
  inconsistent.days[0].totals.calories = 1500;
  assert.throws(() => validateWeeklyPlan(inconsistent, saved.request), /weeklyPlanInvalid/);
  await nativeJournal.saveJournal('weekly-plan-test', { ...journal, weeklyMealPlan: saved });
  const reopened = await nativeJournal.loadJournal('weekly-plan-test');
  assert.deepEqual(reopened.weeklyMealPlan, saved);
  assert.ok(sameWeeklyPlanRequest(reopened.weeklyMealPlan.request, weeklyPlanRequest(reopened, 'fr', 4).request));
  assert.equal(weeklyPlanRequest({ ...reopened, profile: { ...reopened.profile, allergy: 'peanuts' } }, 'fr', 4).request, undefined);
  assert.equal((await nativeJournal.loadJournal('weekly-plan-other-account')).weeklyMealPlan, undefined);
  const oldRecord = { ...journal, foods: [{ id: 'existing-food' }], groceryItems: [{ id: 'old-item' }],
    weeklyMealPlan: { ...saved, checked: [0], groceryEdits: { 0: 100 }, plan: { ...saved.plan, grocery: [{ name: 'old', grams: 1 }] } } };
  database.prepare('INSERT INTO journal (user_id, payload) VALUES (?, ?)').run('legacy-shopping-test', JSON.stringify(oldRecord));
  const migrated = await nativeJournal.loadJournal('legacy-shopping-test', true);
  assert.deepEqual(migrated.weeklyMealPlan, saved);
  assert.deepEqual(migrated.foods, oldRecord.foods);
  assert.ok(!('groceryItems' in migrated));
  assert.deepEqual(JSON.parse(database.prepare('SELECT payload FROM journal WHERE user_id = ?').get('legacy-shopping-test').payload), migrated);
  payload.plan.days[6].meals[0].nutrition.protein_g = 30;
  assert.doesNotThrow(() => normalizeMealPlan(payload, request));
  payload.plan.days[6].meals[0].nutrition.protein_g = 29;
  assert.throws(() => normalizeMealPlan(payload, request), /tolerance/);
  payload.plan.days.pop();
  assert.throws(() => normalizeMealPlan(payload, request), /week/);
  const rate = await generateMealPlan(request, 'fixture-key', async () => new Response(null, { status: 429 }));
  assert.equal(rate.status, 429);
  assert.equal(rate.body.error, 'rate');
  assert.equal(rate.body.upstreamStatus, 429);
  const upstream = await generateMealPlan(request, 'fixture-key', async () => new Response(null, { status: 524, headers: { 'cf-ray': 'test-ray' } }));
  assert.equal(upstream.status, 502);
  assert.equal(upstream.body.error, 'upstream_http');
  assert.equal(upstream.body.upstreamStatus, 524);
  assert.equal(upstream.body.ray, 'test-ray');
  let redirectCalls = 0;
  const redirect = await generateMealPlan(request, 'fixture-key', async (_url, options) => {
    redirectCalls++;
    assert.equal(options.redirect, 'manual');
    return new Response(null, { status: 302, headers: { Location: 'https://redirect.example.test' } });
  });
  assert.equal(redirectCalls, 1);
  assert.equal(redirect.body.upstreamStatus, 302);
  assert.equal(redirect.body.error, 'upstream_http');
});

test('measurement conversions and energy targets use consistent units', () => {
  const imperial = { measurements: 'imperial', weight: '200', height: '5', inches: '11' };
  assert.ok(Math.abs(model.metricWeight(imperial) - 90.718474) < 1e-6);
  assert.ok(Math.abs(model.metricHeight(imperial) - 180.34) < 1e-6);
  assert.equal(model.energyEstimate(profile).bmr, 1780);
  assert.deepEqual(model.energy(profile), { calories: 2136, protein: 96, carbs: 278, fat: 71 });
});

test('weight decisions are exclusive and target weight is validated with the profile units', () => {
  const goalStep = model.steps.find(step => step.id === 'goals');
  const changed = model.toggleChoice({ ...profile, goals: ['build', 'strength'], targetWeight: '75' }, goalStep, 'lose');
  assert.deepEqual(changed.goals, ['strength', 'lose']);
  assert.equal(model.validStep(goalStep, changed), true);
  assert.equal(model.validStep(goalStep, { ...changed, targetWeight: '0' }), false);
  assert.equal(model.validStep(goalStep, { ...changed, targetWeight: '150', measurements: 'imperial' }), true);
});

test('manual diary estimates energy from entered macros only when calories are absent', () => {
  assert.deepEqual(model.foodNutrients({ protein: '10', carbs: '20', fat: '5' }), {
    calories: 165, protein: 10, carbs: 20, fat: 5, fiber: undefined, sugar: undefined, sodium: undefined,
  });
  assert.equal(model.foodNutrients({ calories: '150', protein: '10', carbs: '20', fat: '5' }).calories, 150);
  assert.equal(model.foodNutrients({ protein: '-3', carbs: '0', fat: '0' }), undefined);
  assert.equal(model.foodNutrients({ calories: '200', protein: '10', carbs: '20' }), undefined);
});

test('regeneration checks menu identity independently of day order and portion sizes', () => {
  const first = { meals: [{ ingredients: [{ name: 'Oats', grams: 30 }] }] };
  const second = { meals: [{ ingredients: [{ name: 'Rice', grams: 75 }] }] };
  const plan = { days: [first, second] };
  assert.equal(sameWeeklyMenu(plan, { days: [second, { meals: [{ ingredients: [{ name: 'oats', grams: 50 }] }] }] }), true);
  assert.equal(sameWeeklyMenu(plan, { days: [second, second] }), false);
});

test('portions and diary totals preserve missing nutrient values', () => {
  const scaled = portion({ calories: 180, protein: 10, carbs: 18, fat: 7, fiber: 3 }, 150);
  assert.equal(scaled.calories, 270);
  assert.equal(scaled.fiber, 4.5);
  assert.equal(scaled.sodium, undefined);
  assert.equal(model.totals([scaled, { ...scaled, fiber: undefined }]).fiber, undefined);
});

test('workout gating and injury exclusions are enforced before saving', () => {
  assert.equal(getWorkout({ ...profile, screening: ['chestPain'] }), undefined);
  assert.equal(model.energy({ ...profile, medical: ['cardiac'] }), undefined);
  assert.equal(model.safety({ ...profile, age: '17' }), 'clearance');
  const adapted = getWorkout({ ...profile, goals: ['strength'], injuries: ['knees'], injuryStatus: 'historical' });
  assert.ok(adapted.exercises.includes('pushup'));
  assert.ok(!adapted.exercises.includes('squat'));
  const equipped = { ...profile, goals: ['strength'], equipment: ['dumbbells', 'bands'] };
  assert.ok(getWorkout(equipped, { bandRow: 'row' }).exercises.includes('row'));
  assert.ok(getWorkout({ ...equipped, equipment: ['bands'] }, { bandRow: 'row' }).exercises.includes('bandRow'));
  const plan = getWorkout({ ...profile, goals: ['mobility'] });
  const journal = {
    ...model.emptyJournal, profile: { ...profile, goals: ['mobility'] },
    activeWorkout: { day: '2026-11-23', plan: JSON.stringify(plan), completed: plan.exercises },
  };
  assert.equal(finishSavedWorkout({ ...journal, activeWorkout: { ...journal.activeWorkout, completed: [] } }).workouts.length, 0);
  const saved = finishSavedWorkout(journal);
  assert.equal(saved.workoutHistory[0].title, 'mobilitySession');
  assert.deepEqual(saved.workouts, ['2026-11-23']);
  assert.equal(finishSavedWorkout(saved), saved);
});

test('meal planning fills open slots and preserves existing entries', () => {
  const food = { id: 'original', name: 'Oats', day: '2026-11-23', meal: 'breakfast', grams: 40 };
  const favorite = { id: 'favorite', meal: 'breakfast', entries: [food] };
  const initial = [food];
  const planned = addSavedMealToPlan(initial, favorite, '2026-11-23', 7);
  assert.equal(planned.length, 7);
  assert.equal(planned[0], food);
  assert.equal(planned.at(-1).day, '2026-11-29');
  assert.equal(new Set(planned.map(item => item.id)).size, 7);
  assert.equal(addSavedMealToPlan(planned, favorite, '2026-11-23', 7), planned);
});

test('personal export excludes photo URIs and includes saved preferences', () => {
  const data = exportContent({
    ...model.emptyJournal, photos: [{ id: 'photo', uri: 'private-file', day: '2026-11-23', angle: 'front' }],
    loggingGoals: { 7: 4, 30: 16 }, reminderPrefs: { achievement: true },
  }, 'fr', new Date('2026-11-23T12:00:00Z'));
  assert.deepEqual(data.bodyPhotos, [{ day: '2026-11-23', angle: 'front' }]);
  assert.equal(data.notificationPreferences.achievement, true);
  assert.equal(data.loggingGoals[7], 4);
});

test('SQLite migration encrypts legacy entries and isolates accounts', async () => {
  legacyStorage.set('fitvision.journal.alpha', JSON.stringify({ foods: [{ name: 'Oats' }], workouts: ['2026-11-23'] }));
  const migrated = await nativeJournal.loadJournal('alpha');
  assert.equal(migrated.foods[0].name, 'Oats');
  assert.equal(migrated.workouts.length, 1);
  assert.equal(database.prepare('PRAGMA user_version').get().user_version, 1);
  const stored = database.prepare('SELECT payload FROM journal WHERE user_id = ?').get('alpha').payload;
  assert.match(stored, /^aes1:/);
  assert.ok(!stored.includes('Oats'));
  assert.ok(!legacyStorage.has('fitvision.journal.alpha'));
  assert.deepEqual(await nativeJournal.loadJournal('beta'), model.emptyJournal);
  await nativeJournal.saveJournal('beta', { ...model.emptyJournal, profile: { name: 'Second account' } });
  assert.deepEqual((await nativeJournal.loadJournal('alpha')).workouts, ['2026-11-23']);
  await nativeJournal.eraseJournal('alpha');
  assert.deepEqual(await nativeJournal.loadJournal('alpha'), model.emptyJournal);
  assert.equal((await nativeJournal.loadJournal('beta')).profile.name, 'Second account');
});

test('offline restore accepts only a stored account and respects rejected credentials', async t => {
  assert.equal(await restore(), null);
  secureStorage.set('fitvision.session', JSON.stringify({ id: 'alpha', refresh: 'stored-token' }));
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('network unavailable'); });
  assert.deepEqual(await restore(), { id: 'alpha', refresh: 'stored-token', token: '' });
  fetch.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  assert.equal(await restore(), null);
  assert.equal(secureStorage.has('fitvision.session'), false);
});

test('challenge windows count calendar days and ignore future entries', () => {
  const journal = {
    ...model.emptyJournal,
    water: { '2026-10-31': 250, '2026-11-01': 500, '2026-11-04': 500 },
    consistencyChallenge: startChallenge(7, 'waterChallenge', '2026-10-31'),
  };
  assert.deepEqual(challengeProgress(journal, '2026-11-01'), {
    progress: 2, target: 5, completed: false, expired: false, daysRemaining: 6,
  });
  assert.equal(challengeProgress(journal, '2026-11-07').expired, true);
  assert.equal(currentLoggingStreak(journal, '2026-11-02'), 2);
  assert.equal(report(journal, 2, new Date('2026-11-01T12:00:00')).waterMl, 750);
  assert.equal(achievements(journal).find(item => item.id === 'hydrationWeekBadge').progress, 3);
});

test('interstitials require both a completion threshold and elapsed cooldown', () => {
  const { completionsPerAd, minimumIntervalMs } = interstitialPolicy;
  assert.equal(canShowInterstitial(completionsPerAd - 1, undefined, 100), false);
  assert.equal(canShowInterstitial(completionsPerAd, undefined, 100), true);
  assert.equal(canShowInterstitial(completionsPerAd, 0, minimumIntervalMs - 1), false);
  assert.equal(canShowInterstitial(completionsPerAd, 0, minimumIntervalMs), true);
});

test('language changes update achievement labels', async () => {
  for (const [locale, label] of [['en', 'Achievements'], ['fr', 'Réussites'], ['es-419', 'Logros']]) {
    await i18n.changeLanguage(locale);
    assert.equal(i18n.t('achievements'), label);
  }
});

test('weekly planning and allergy notices are localized in all three app languages', async () => {
  for (const [locale, title] of [['fr', 'Programme hebdomadaire personnalisé'], ['en', 'Personalized weekly plan'], ['es-419', 'Plan semanal personalizado']]) {
    await i18n.changeLanguage(locale);
    assert.equal(i18n.t('weeklyPlanTitle'), title);
    assert.ok(i18n.t('recipeSuggestionsUnavailable', { defaultValue: '' }));
    assert.notEqual(i18n.t('weeklyPlanDay', { day: 7 }), 'weeklyPlanDay');
    assert.match(i18n.t('weeklyPlanDay', { day: 7 }), /7/);
  }
});

test('offline coaching and invalid catalogue queries fall back without a provider', async () => {
  assert.deepEqual(await coachReply('How much water?', 'en', ''), { topic: 'hydrationHabits', source: 'local-rules' });
  assert.deepEqual(await coachReply('I have chest pain', 'en', ''), { topic: 'medicalBoundary', source: 'local-rules' });
  assert.deepEqual(await searchFoods('invalid barcode', 'en', true), []);
});

test('recipe integration rejects invalid upstream data and surfaces service failures', async () => {
  const request = { language: 'en', meal: 'lunch', servings: 2, availableIngredients: [], restrictions: [], preferences: [] };
  const malformed = createMongustoRecipeProvider({ request: async () => ({ recipes: [{ name: 'Incomplete' }] }) });
  assert.deepEqual(await malformed.generate(request), []);
  await assert.rejects(malformed.generate({ ...request, servings: 0 }), /recipe request/);
  const offline = createMongustoRecipeProvider({ request: async () => { throw new Error('offline'); } });
  await assert.rejects(offline.generate(request), /offline/);
});
