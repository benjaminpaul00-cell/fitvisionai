import { importedExerciseRecords } from './imported-exercise-catalog';

export type Exercise = 'walking' | 'squat' | 'pushup' | 'row' | 'bridge' | 'bandRow' | 'machineRow' | 'barbellSquat' | 'dumbbellPress' | 'deadBug' | 'calfRaise' | 'dumbbellCurl' | `repdb:${string}` | `gymvisual:${string}`;

export type ExerciseEquipment = 'bodyweight' | 'dumbbells' | 'barbells' | 'bands' | 'machines';
export type ExerciseRecord = {
  id: Exercise;
  target: string;
  secondary: string[];
  equipment: ExerciseEquipment[];
  difficulty: 'beginner' | 'intermediate' | 'expert';
  requiredEquipment?: string[];
  category?: string;
  force?: string;
  timed?: boolean;
  contraindications: string[];
  alternatives: Exercise[];
  restSeconds: number;
};

const builtInExercises: ExerciseRecord[] = [
  { id: 'walking', target: 'legs', secondary: ['cardio'], equipment: [], difficulty: 'beginner', contraindications: ['knees', 'ankles', 'feet'], alternatives: ['deadBug'], restSeconds: 30 },
  { id: 'squat', target: 'legs', secondary: ['glutes'], equipment: ['bodyweight'], difficulty: 'beginner', contraindications: ['hips', 'knees', 'ankles', 'feet'], alternatives: ['deadBug'], restSeconds: 60 },
  { id: 'barbellSquat', target: 'legs', secondary: ['glutes', 'core'], equipment: ['barbells'], difficulty: 'intermediate', contraindications: ['lowerBack', 'hips', 'knees', 'ankles', 'feet'], alternatives: ['squat'], restSeconds: 90 },
  { id: 'pushup', target: 'chest', secondary: ['shoulders', 'arms'], equipment: ['bodyweight'], difficulty: 'beginner', contraindications: ['shoulders', 'elbows', 'wrists'], alternatives: ['dumbbellPress'], restSeconds: 60 },
  { id: 'dumbbellPress', target: 'chest', secondary: ['shoulders', 'arms'], equipment: ['dumbbells'], difficulty: 'beginner', contraindications: ['shoulders', 'elbows', 'wrists'], alternatives: ['pushup'], restSeconds: 60 },
  { id: 'row', target: 'backMuscles', secondary: ['arms'], equipment: ['dumbbells'], difficulty: 'beginner', contraindications: ['shoulders', 'elbows', 'wrists', 'lowerBack'], alternatives: ['bandRow', 'machineRow'], restSeconds: 60 },
  { id: 'bandRow', target: 'backMuscles', secondary: ['arms'], equipment: ['bands'], difficulty: 'beginner', contraindications: ['shoulders', 'elbows', 'wrists'], alternatives: ['row', 'machineRow'], restSeconds: 60 },
  { id: 'machineRow', target: 'backMuscles', secondary: ['arms'], equipment: ['machines'], difficulty: 'beginner', contraindications: ['shoulders', 'elbows', 'wrists', 'lowerBack'], alternatives: ['row', 'bandRow'], restSeconds: 60 },
  { id: 'bridge', target: 'glutes', secondary: ['core'], equipment: ['bodyweight'], difficulty: 'beginner', contraindications: ['lowerBack', 'hips', 'knees'], alternatives: ['deadBug'], restSeconds: 45 },
  { id: 'deadBug', target: 'core', secondary: ['hips'], equipment: ['bodyweight'], difficulty: 'beginner', contraindications: ['lowerBack', 'hips'], alternatives: ['bridge'], restSeconds: 45 },
  { id: 'calfRaise', target: 'legs', secondary: ['calves'], equipment: ['bodyweight'], difficulty: 'beginner', contraindications: ['ankles', 'feet', 'knees'], alternatives: [], restSeconds: 45 },
  { id: 'dumbbellCurl', target: 'arms', secondary: ['forearms'], equipment: ['dumbbells'], difficulty: 'beginner', contraindications: ['shoulders', 'elbows', 'wrists'], alternatives: [], restSeconds: 60 },
];

export const exerciseLibrary = [...builtInExercises, ...importedExerciseRecords];
const exercisesById = new Map(exerciseLibrary.map(record => [record.id, record]));
export const exerciseRecord = (id: Exercise) => exercisesById.get(id);

export function filterExercises(query: string, equipment: ExerciseEquipment | 'allExercises', localize: (key: string) => string = key => key) {
  const clean = query.trim().toLocaleLowerCase();
  return builtInExercises.filter(exercise => (equipment === 'allExercises' || exercise.equipment.includes(equipment)) &&
    (!clean || [localize(exercise.id), localize(`${exercise.id}Hint`), localize(exercise.target),
      ...exercise.secondary.map(localize), ...exercise.equipment.map(localize)].some(value => value.toLocaleLowerCase().includes(clean))));
}
