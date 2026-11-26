import { Image } from 'expo-image';
import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Exercise } from './training';
import { Button, Txt, styles } from './ui';
import { importedExerciseMedia } from './exercise-media.generated';
import { exercisePresentation } from './exercise-presentation';
import { exerciseMediaReview } from './exercise-review';
import { gymVisualMedia } from './gym-visual-media.generated';
import { gymVisualStills as catalogueStills } from './gym-visual-stills.generated';
import { gymVisualReviewedStills } from './gym-visual-reviewed-stills';

const gymVisualStills = { ...catalogueStills, ...gymVisualReviewedStills };

const diagrams: Record<Exercise, number> = {
  walking: require('../../assets/exercise-diagrams/walking.png'),
  squat: require('../../assets/exercise-diagrams/squat.png'),
  barbellSquat: require('../../assets/exercise-diagrams/barbellSquat.png'),
  pushup: require('../../assets/exercise-diagrams/pushup.png'),
  dumbbellPress: require('../../assets/exercise-diagrams/dumbbellPress.png'),
  row: require('../../assets/exercise-diagrams/row.png'),
  bandRow: require('../../assets/exercise-diagrams/bandRow.png'),
  machineRow: require('../../assets/exercise-diagrams/machineRow.png'),
  bridge: require('../../assets/exercise-diagrams/bridge.png'),
  deadBug: require('../../assets/exercise-diagrams/deadBug.png'),
  calfRaise: require('../../assets/exercise-diagrams/calfRaise.png'),
  dumbbellCurl: require('../../assets/exercise-diagrams/dumbbellCurl.png'),
};

const animations: Partial<Record<Exercise, number>> = {
  calfRaise: require('../../assets/exercise-diagrams/calfRaise.gif'),
  dumbbellCurl: require('../../assets/exercise-diagrams/dumbbellCurl.gif'),
  'repdb:push-up': require('../../assets/exercise-diagrams/commons-push-up.gif'),
};

const additionalDemonstrations: Partial<Record<Exercise, { animation: number; still: number; source: 'workoutFreeVideos' | 'commonsSquat' }>> = {
  'repdb:lying-leg-raise': {
    animation: require('../../assets/workout-free-videos/lying-leg-raise.gif'),
    still: require('../../assets/workout-free-videos/lying-leg-raise.jpg'),
    source: 'workoutFreeVideos',
  },
  barbellSquat: {
    animation: require('../../assets/commons-exercise-videos/barbell-back-squat.gif'),
    still: require('../../assets/commons-exercise-videos/barbell-back-squat.jpg'),
    source: 'commonsSquat',
  },
};

export function ExerciseDemo({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  return <ExerciseMedia key={exercise} exercise={exercise} compact={compact} />;
}

function ExerciseMedia({ exercise, compact }: { exercise: Exercise; compact: boolean }) {
  const { t, i18n } = useTranslation();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState<number[]>([]);
  const imported = importedExerciseMedia[exercise];
  const animation = !compact && animations[exercise];
  const licensed = gymVisualMedia[exercise];
  if (licensed) {
    return <LoopingExerciseDemo exercise={exercise} compact={compact} media={licensed} source="gymVisual" />;
  }
  const additional = additionalDemonstrations[exercise];
  if (additional) {
    return <LoopingExerciseDemo exercise={exercise} compact={compact} media={additional} source={additional.source} />;
  }
  if (gymVisualStills[exercise] && !animation) {
    return <View style={styles.column}>
      <GymVisualPhases exercise={exercise} compact={compact} />
      <Link href="https://gymvisual.com/" style={styles.small}>© Gym visual</Link>
    </View>;
  }
  if (imported) {
    const review = exerciseMediaReview(exercise);
    const start = review?.swapPhases ? imported.peak : imported.start;
    const peak = review?.hidePeak ? undefined : review?.swapPhases ? imported.start : imported.peak;
    const name = exercisePresentation(exercise, i18n.resolvedLanguage)?.name;
    const phases = start && peak && !compact ? [['exerciseDemoStart', start], ['exerciseDemoPeak', peak]] as const
      : [['exerciseDemoIllustration', imported.main ?? start ?? peak]] as const;
    return <View style={styles.column}>
      {playing && animation && !failed.includes(animation) ? <Image source={animation} contentFit="contain" cachePolicy="disk"
        recyclingKey={`${exercise}:animation`} onError={() => setFailed(previous => [...previous, animation])}
        style={{ width: '100%', aspectRatio: 100 / 54, borderRadius: 8, backgroundColor: 'white' }}
        accessible accessibilityLabel={t('exerciseDemoLabel', { exercise: name ?? exercise })} /> :
      <View style={styles.row}>
      {phases.map(([label, source]) => <View key={label} style={styles.grow}>
        {source && !failed.includes(source) ? <Image source={source} contentFit="contain" cachePolicy="disk"
          recyclingKey={`${exercise}:${label}`} onError={() => setFailed(previous => [...previous, source])}
          style={{ width: '100%', aspectRatio: 1, borderRadius: 8 }} accessible accessibilityLabel={`${name ?? exercise} · ${t(label)}`} />
          : <Txt variant="small">{t('exerciseMediaUnavailable')}</Txt>}
        {!compact && source && !failed.includes(source) && <Txt variant="small">{t(label)}</Txt>}
      </View>)}
      </View>}
      {animation && !failed.includes(animation) && <>
        <Button label={t(playing ? 'stopExerciseDemo' : 'playExerciseDemo')} tone="secondary" onPress={() => setPlaying(value => !value)} />
        <Link href="https://commons.wikimedia.org/wiki/File:Man_Doing_Push_Ups_GIF_Animation_Loop.gif">Man Doing Push Ups GIF Animation Loop · Videoplasty.com · Wikimedia Commons</Link>
        <Link href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Link>
      </>}
      {review.status !== 'visually-verified' && review.status !== 'replaced' && <Txt variant="small">{t(compact ? 'exerciseMediaPendingShort' : 'exerciseMediaPending')}</Txt>}
    </View>;
  }
  return <View>
    <Image source={playing && animation ? animation : diagrams[exercise]} contentFit="contain" style={{ width: '100%', aspectRatio: 840 / 320, borderRadius: 8 }}
      accessible accessibilityLabel={t('exerciseDemoLabel', { exercise: t(exercise) })} />
    {!compact && !playing && <View style={styles.spread}>
      <Txt variant="small">{t('exerciseDemoStart')}</Txt>
      <Txt variant="small">{t(exercise === 'walking' ? 'exerciseDemoNextStep' : 'exerciseDemoEnd')}</Txt>
    </View>}
    {animation ? <Button label={t(playing ? 'stopExerciseDemo' : 'playExerciseDemo')} tone="secondary" onPress={() => setPlaying(value => !value)} /> : null}
  </View>;
}

function GymVisualPhases({ exercise, compact }: { exercise: Exercise; compact: boolean }) {
  const { t, i18n } = useTranslation();
  const [failed, setFailed] = useState<number[]>([]);
  const media = gymVisualStills[exercise];
  if (!media) return null;
  const name = exercisePresentation(exercise, i18n.resolvedLanguage)?.name ?? t(exercise);
  const phases = !compact && media.end
    ? [['exerciseDemoStart', media.start], ['exerciseDemoEnd', media.end]] as const
    : [['exerciseDemoIllustration', media.start]] as const;
  return <View style={styles.column}>
    <View style={styles.row}>
      {phases.map(([label, source]) => <View key={label} style={styles.grow}>
        {failed.includes(source) ? <Txt variant="small">{t('exerciseMediaUnavailable')}</Txt>
          : <Image source={source} contentFit="contain" recyclingKey={`${exercise}:${label}`}
            onError={() => setFailed(previous => [...previous, source])}
            style={{ width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: 'white' }}
            accessible accessibilityLabel={`${name} · ${t(label)}`} />}
        {!compact && <Txt variant="small">{t(label)}</Txt>}
      </View>)}
    </View>
    {media.pending && !compact && <Txt variant="small">{t('exerciseMediaPending')}</Txt>}
  </View>;
}

function LoopingExerciseDemo({ exercise, compact, media, source }: {
  exercise: Exercise; compact: boolean; media: { animation: number; still: number };
  source: 'gymVisual' | 'workoutFreeVideos' | 'commonsSquat';
}) {
  const { t, i18n } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [stillFailed, setStillFailed] = useState(false);
  const [originalFailed, setOriginalFailed] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const name = exercisePresentation(exercise, i18n.resolvedLanguage)?.name ?? t(exercise);
  const play = focused && !compact && !paused && !failed;
  const original = importedExerciseMedia[exercise];
  const safeOriginal = original?.main ?? (exerciseMediaReview(exercise).swapPhases ? original?.peak : original?.start) ?? diagrams[exercise];
  const style = { width: '100%' as const, aspectRatio: source === 'gymVisual' ? 1 : 16 / 9, borderRadius: 8, backgroundColor: 'white' };
  return <View style={styles.column}>
    {play ? <Image source={media.animation} placeholder={media.still} placeholderContentFit="contain"
      autoplay contentFit="contain" cachePolicy="disk" recyclingKey={`${exercise}:gym-visual-animation`}
      onError={() => setFailed(true)} style={style} accessible
      accessibilityLabel={t('exerciseDemoLabel', { exercise: name })} />
      : source === 'gymVisual' && gymVisualStills[exercise] ? <GymVisualPhases exercise={exercise} compact={compact} />
      : !stillFailed || (safeOriginal && !originalFailed) ? <Image source={stillFailed ? safeOriginal : media.still}
        contentFit="contain" cachePolicy="disk" recyclingKey={`${exercise}:gym-visual-still`}
        onError={() => stillFailed ? setOriginalFailed(true) : setStillFailed(true)} style={style} accessible
        accessibilityLabel={`${name} · ${t('exerciseDemoIllustration')}`} />
        : <Txt variant="small">{t('exerciseMediaUnavailable')}</Txt>}
    {!compact && !failed && <Button label={t(paused ? 'playExerciseDemo' : 'stopExerciseDemo')}
      tone="secondary" onPress={() => setPaused(value => !value)} />}
    {source === 'gymVisual' ? <Link href="https://gymvisual.com/" style={styles.small}>
      © Gym visual — https://gymvisual.com/
    </Link> : source === 'commonsSquat' ? <>
      <Link href="https://commons.wikimedia.org/wiki/File:Squat_-_exercise_demonstration_video.webm" style={styles.small}>
        FitnessScape · Wikimedia Commons · GIF
      </Link>
      <Link href="https://creativecommons.org/licenses/by/3.0/" style={styles.small}>CC BY 3.0</Link>
    </> : <Link href="https://github.com/namnq/workout-free-videos" style={styles.small}>
      Workout Free Videos · CC0 1.0
    </Link>}
  </View>;
}
