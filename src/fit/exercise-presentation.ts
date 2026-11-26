import { machineFrench } from './exercise-french.generated';
import { exerciseTerm, type ExerciseLocale } from './exercise-glossary';
import { importedExercise, importedExerciseRows } from './imported-exercise-catalog';

const french: Record<string, { name: string; instructions: string[] }> = {
  'repdb:bench-press': {
    name: 'Développé couché à la barre',
    instructions: ['Allonge-toi sur le banc, les yeux sous la barre.', 'Saisis la barre un peu plus large que les épaules.', 'Sors la barre du support et descends-la vers le milieu de la poitrine.', 'Repousse la barre jusqu’à tendre les bras.'],
  },
  'repdb:bodyweight-squat': {
    name: 'Squat au poids du corps',
    instructions: ['Place les pieds à la largeur des épaules et tends les bras devant toi.', 'Fléchis les hanches et les genoux en reculant les hanches.', 'Descends dans une amplitude confortable en gardant les pieds au sol.', 'Pousse dans le sol pour revenir debout.'],
  },
  'repdb:goblet-squat': {
    name: 'Goblet squat avec kettlebell',
    instructions: ['Tiens la kettlebell à deux mains devant la poitrine.', 'Fléchis les hanches et les genoux en gardant la charge près de la poitrine.', 'Pousse dans le sol pour revenir debout.'],
  },
  'repdb:push-up': {
    name: 'Pompes',
    instructions: ['Place-toi en planche haute, les mains à la largeur des épaules.', 'Descends la poitrine vers le sol en fléchissant les coudes.', 'Repousse le sol pour revenir en planche haute.', 'Garde la tête, le bassin et les chevilles alignés.'],
  },
  'repdb:plank': {
    name: 'Planche sur les avant-bras',
    instructions: ['Pose les avant-bras au sol, les coudes sous les épaules.', 'Prends appui sur les pointes de pieds et serre légèrement les abdominaux.', 'Garde la tête et le bassin alignés avec le tronc. Respire régulièrement pendant le maintien.'],
  },
  'repdb:db-bench-press': {
    name: 'Développé couché avec haltères',
    instructions: ['Allonge-toi sur un banc plat, les pieds au sol et un haltère dans chaque main.', 'Descends les haltères de part et d’autre de la poitrine en contrôlant le mouvement.', 'Repousse les haltères au-dessus de la poitrine, puis recommence.'],
  },
  'repdb:ab-wheel-rollout': {
    name: 'Extension à la roue abdominale à genoux',
    instructions: ['À genoux, saisis les poignées de la roue et place-la sous les épaules.', 'Fais rouler la roue vers l’avant en gardant les abdominaux engagés.', 'Arrête-toi avant de creuser le bas du dos et ramène la roue vers toi.'],
  },
};

export function exercisePresentation(id: string, locale: string | undefined) {
  const row = importedExercise(id);
  if (!row) return;
  if (locale?.startsWith('fr')) {
    if (row.nameFr && row.instructionsFr?.length) return {
      name: row.nameFr, instructions: row.instructionsFr, tips: row.tips, locale: 'fr', needsReview: true,
    };
    const translated = (machineFrench as Record<string, { name: string; instructions: string[]; tips: string[]; flagged: number[] }>)[id];
    if (translated) return {
      ...translated, ...french[id], locale: 'fr', needsReview: Boolean(translated.flagged.length) || !french[id] || translated.tips.length > 0,
    };
  }
  if (locale?.startsWith('es') && row.nameEs && row.instructionsEs.length) {
    return { name: row.nameEs, instructions: row.instructionsEs, tips: row.tipsEs, locale: 'es', needsReview: Boolean(row.sourceId) };
  }
  return { name: row.name, instructions: row.instructions, tips: row.tips, locale: 'en', needsReview: false };
}

export function exerciseDetails(id: string, language: string | undefined) {
  const row = importedExercise(id);
  if (!row) return;
  const locale: ExerciseLocale = language?.startsWith('fr') ? 'fr' : language?.startsWith('es') ? 'es' : 'en';
  const label = (term: string) => exerciseTerm(term, locale) ?? term.replaceAll('_', ' ');
  const alternatives = row.variation ? importedExerciseRows.filter(other => other.id !== id && other.variation === row.variation)
    .slice(0, 5).flatMap(other => exercisePresentation(other.id, language)?.name ?? []) : [];
  return { primary: row.primary.map(label), secondary: row.secondary.map(label), equipment: label(row.equipment ?? 'bodyweight'),
    category: label(row.category), level: label(row.level), alternatives };
}
