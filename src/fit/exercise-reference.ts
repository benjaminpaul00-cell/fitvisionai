import source from '../../assets/data/exercise-reference.json';
import type { ExerciseEquipment } from './exercise-library';

export type ReferenceExercise = {
  id: string;
  name: string;
  equipment: string | null;
  level: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  category: string;
  instructions: string[];
};

const exercises: ReferenceExercise[] = source;
export const referenceExerciseCount = exercises.length;
export const referenceLevels = ['allExercises', 'beginner', 'intermediate', 'expert'] as const;
export type ReferenceLevel = typeof referenceLevels[number];
const equipmentNames: Record<ExerciseEquipment, string[]> = {
  bodyweight: ['body only'], dumbbells: ['dumbbell'], barbells: ['barbell', 'e-z curl bar'], bands: ['bands'], machines: ['machine', 'cable'],
};
const aliases = new Map([
  ['pectoraux', 'chest'], ['pecho', 'chest'], ['dos', 'back'], ['espalda', 'back'],
  ['epaules', 'shoulders'], ['hombros', 'shoulders'], ['fessiers', 'glutes'], ['gluteos', 'glutes'],
  ['haltère', 'dumbbell'], ['haltere', 'dumbbell'], ['mancuerna', 'dumbbell'], ['mancuernas', 'dumbbell'],
  ['abdominaux', 'abdominals'], ['abdominales', 'abdominals'],
]);
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

export function filterReferenceExercises(query: string, equipment: ExerciseEquipment | 'allExercises', level: ReferenceLevel) {
  const words = normalize(query).split(/\s+/).filter(Boolean).map(word => aliases.get(word) ?? word);
  return exercises.filter(exercise => {
    if (equipment !== 'allExercises' && !equipmentNames[equipment].includes(exercise.equipment ?? '')) return false;
    if (level !== 'allExercises' && exercise.level !== level) return false;
    const text = [exercise.name, exercise.equipment, exercise.category, ...exercise.primaryMuscles, ...exercise.secondaryMuscles].join(' ').toLowerCase();
    return words.every(word => text.includes(word) || (word === 'back' && text.includes('lats')));
  });
}
