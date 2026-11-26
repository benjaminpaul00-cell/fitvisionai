import { importedExerciseData } from './exercise-catalog.generated';
import gymVisualData from './gym-visual-catalogue.json' with { type: 'json' };
import type { Exercise, ExerciseRecord } from './exercise-library';

const muscleGroup: Record<string, string> = {
  pectoralis_major: 'chest', pectoralis_minor: 'chest',
  latissimus_dorsi: 'backMuscles', trapezius: 'backMuscles', rhomboids: 'backMuscles',
  erector_spinae: 'backMuscles', lats: 'backMuscles', teres_major: 'backMuscles',
  anterior_deltoid: 'shoulders', lateral_deltoid: 'shoulders', posterior_deltoid: 'shoulders', deltoids: 'shoulders',
  biceps_brachii: 'arms', brachialis: 'arms', brachioradialis: 'arms', triceps_brachii: 'arms', forearms: 'arms',
  forearm_flexors: 'arms', forearm_extensors: 'arms', infraspinatus_teres_minor: 'shoulders',
  rectus_abdominis: 'core', obliques: 'core', transverse_abdominis: 'core', abdominals: 'core',
  gluteus_maximus: 'glutes', gluteus_medius: 'glutes', gluteus_minimus: 'glutes', glutes: 'glutes',
  quadriceps: 'legs', hamstrings: 'legs', adductors: 'legs', abductors: 'legs', hip_flexors: 'legs',
  gastrocnemius: 'legs', soleus: 'legs', tibialis_anterior: 'legs', calves: 'legs',
  serratus_anterior: 'chest',
};

type CatalogueRow = {
  id: string;
  name: string;
  nameEs: string;
  instructions: string[];
  instructionsEs: string[];
  tips: string[];
  tipsEs: string[];
  level: string;
  category: string;
  equipment: string | null;
  bodyweight: boolean;
  primary: string[];
  secondary: string[];
  force: string | null;
  variation: string | null;
  eligible: boolean;
  sourceId?: string;
  nameFr?: string;
  instructionsFr?: string[];
  requiredEquipment?: string[];
};

const gymVisualRows: CatalogueRow[] = gymVisualData;
const linkedIds = new Set(gymVisualRows.map(row => row.id));
export const importedExerciseRows: CatalogueRow[] = [
  ...gymVisualRows, ...importedExerciseData.filter(row => !linkedIds.has(row.id)),
];
const byId = new Map(importedExerciseRows.map(row => [row.id, row]));

export function importedExercise(id: string) {
  return byId.get(id);
}

export const importedEquipment = [...new Set([...importedExerciseData, ...gymVisualRows]
  .flatMap(row => row.equipment ? [row.equipment] : []))].sort();

export const importedExerciseRecords: ExerciseRecord[] = [
  ...importedExerciseData, ...gymVisualRows.filter(row => row.id.startsWith('gymvisual:')),
].flatMap((row: CatalogueRow) => {
  if (!row.eligible || (!row.equipment && !row.bodyweight)) return [];
  const target = muscleGroup[row.primary[0]];
  if (!target) return [];
  const difficulty = row.level === 'advanced' ? 'expert' : row.level;
  if (difficulty !== 'beginner' && difficulty !== 'intermediate' && difficulty !== 'expert') return [];
  const secondary = [...new Set([...row.primary.slice(1), ...row.secondary].map(muscle => muscleGroup[muscle]).filter(Boolean))].filter(group => group !== target);
  const requiredEquipment = row.requiredEquipment ?? (row.equipment ? [row.equipment] : []);
  if (!row.requiredEquipment) {
    if (/bench/.test(row.id) && !requiredEquipment.includes('flat_bench')) requiredEquipment.push('flat_bench');
    if (/incline.*bench|decline.*bench/.test(row.id)) requiredEquipment.push('adjustable_bench');
    if (/barbell.*squat|barbell.*bench/.test(row.id)) requiredEquipment.push('rack');
  }
  return [{
    id: row.id as Exercise, target, secondary, equipment: [], requiredEquipment, difficulty,
    category: row.category, force: row.force ?? undefined, timed: row.force === 'static', contraindications: [], alternatives: [],
    restSeconds: row.level === 'beginner' ? 60 : 90,
  }];
});
