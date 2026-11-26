import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Image, Modal, Platform, View } from 'react-native';
import { canPreview, canSignIn, signIn } from './auth';
import { getWorkout, workoutGuidance } from './training';
import { choices, dayKey, energy, hasDeclaredInjury, measure, showsProfileStep, steps, toggleChoice, uid, validStep, value, type Language, type Photo, type Profile, type Step } from './model';
import { pickPhoto, storePhoto } from './media';
import { useFit } from './state';
import { Bar, Brand, Button, Card, Field, Hero, Icon, IconButton, Screen, Selection, Txt, color, radius, spacing, styles, useHydrated, type IconName } from './ui';
import { artwork } from './artwork';

const localeNames: Record<Language, string> = { en: 'English', fr: 'Français', 'es-419': 'Español (Latinoamérica)' };
const optionIcons: Record<string, IconName> = {
  lose: 'flame-outline', build: 'barbell-outline', maintain: 'scale-outline', endurance: 'walk-outline', strength: 'fitness-outline',
  mobility: 'body-outline', fitness: 'pulse-outline', habits: 'sparkles-outline', diabetes1: 'water-outline', diabetes2: 'water-outline',
  cardiac: 'heart-outline', pressure: 'pulse-outline', asthma: 'leaf-outline', bodyweight: 'body-outline', gym: 'barbell-outline',
  homeGym: 'home-outline', outdoors: 'sunny-outline', vegetarian: 'leaf-outline', vegan: 'nutrition-outline', barbells: 'barbell-outline',
};

export function Languages() {
  const { t } = useTranslation();
  const { language, setLanguage } = useFit();
  const [error, setError] = useState(false);
  return <Card><View style={styles.row}><Icon name="globe-outline" tint={color.green} /><Txt variant="section">{t('language')}</Txt></View>
    <Txt variant="small">{t('languageHint')}</Txt>
    {(Object.keys(localeNames) as Language[]).map(locale => <Selection key={locale} title={localeNames[locale]} selected={locale === language}
      onPress={() => { setError(false); void setLanguage(locale).catch(() => setError(true)); }} />)}
    {error && <Txt style={{ color: color.error }}>{t('storageError')}</Txt>}
  </Card>;
}

function Intro() {
  const { t } = useTranslation();
  const { welcomed, confirmWelcome, connect, error: storedError } = useFit();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function authenticate(preview: boolean) {
    setBusy(true);
    setError('');
    try {
      const session = preview && canPreview ? { id: 'development', token: '', refresh: '', preview: true } : await signIn();
      if (session) await connect(session);
    } catch (failure) {
      setError((failure as Error).message === 'unavailable' ? 'authUnavailable' : 'error');
    } finally {
      setBusy(false);
    }
  }

  return <Screen>
    {welcomed ? <>
      <LinearGradient colors={['#0A111D', color.bg, '#0C2830']} style={{ padding: spacing.lg, borderRadius: radius.lg, gap: spacing.lg, borderWidth: 1, borderColor: color.border }}>
        <View style={[styles.center, { gap: 12, paddingVertical: spacing.xl }]}>
          <Icon name="flash" tint={color.green} size={56} />
          <Brand />
          <Txt variant="heading" style={{ textAlign: 'center' }}>{t('account')}</Txt>
        </View>
        {Platform.OS !== 'web' && <Button label={t(Platform.OS === 'ios' ? 'apple' : 'google')}
          icon={Platform.OS === 'ios' ? 'logo-apple' : 'logo-google'} tone={Platform.OS === 'ios' ? 'apple' : 'google'}
          disabled={!canSignIn} busy={busy} onPress={() => void authenticate(false)} />}
        {!canSignIn && <Txt variant="small">{t('authUnavailable')}</Txt>}
        {canPreview && <Button label={t('preview')} icon="construct-outline" tone="secondary" busy={busy} onPress={() => void authenticate(true)} />}
        <View style={styles.row}><Icon name="shield-checkmark-outline" tint={color.green} /><Txt variant="small" style={styles.grow}>{t('accountHint')}</Txt></View>
      </LinearGradient>
    </> : <>
      <View style={{ paddingVertical: spacing.sm }}><Brand /></View>
      <Hero image={artwork.fitness} height={350}>
        <Txt variant="heading">{t('welcome')}</Txt>
        <Txt style={{ maxWidth: 330 }}>{t('welcomeHint')}</Txt>
      </Hero>
      <Button label={t('start')} icon="arrow-forward" onPress={() => void confirmWelcome().catch(() => setError('storageError'))} />
    </>}
    {Boolean(error || storedError) && <Txt style={{ color: color.error }}>{t(error || storedError)}</Txt>}
  </Screen>;
}

export function StepForm({ step, profile, onChange }: { step: Step; profile: Profile; onChange: (profile: Profile) => void }) {
  const { t } = useTranslation();
  const imperial = value(profile, 'measurements') === 'imperial';
  return <View style={styles.column}>
    {['medical', 'injuries', 'screening'].includes(step.id) && <Txt variant="small">{t('safetyHint')}</Txt>}
    {step.id === 'physiology' && <Txt variant="small">{t('physiologyHint')}</Txt>}
    {'options' in step && step.options.map(option => <Selection key={option} icon={optionIcons[option]}
      image={step.id === 'goals' ? option === 'lose' ? artwork.food : ['build', 'strength'].includes(option) ? artwork.training : option === 'fitness' ? artwork.fitness : undefined : undefined}
      description={step.id === 'goals' ? t(`${option}Hint`) : undefined}
      title={t(step.id === 'smoking' && option === 'current' ? 'smokingCurrent' : option)}
      selected={choices(profile, step.id).includes(option) || (step.id === 'measurements' && option === 'metric' && !imperial)}
      onPress={() => onChange(toggleChoice(profile, step, option))} />)}
    {'fields' in step && step.fields.filter(field => field !== 'movement' || hasDeclaredInjury(profile)).flatMap(field => field === 'height' && imperial ? ['height', 'inches'] : [field]).map(field => {
      const label = field === 'height' && imperial ? 'feetHeight' : field;
      const unit = (step.id === 'measurements' || field === 'targetWeight') && !['inches', 'feetHeight'].includes(label)
        ? ['weight', 'targetWeight'].includes(field) ? imperial ? 'lb' : 'kg' : imperial ? 'in' : 'cm' : '';
      return <Field key={field} label={`${t(label)}${unit ? ` (${unit})` : ''}`} value={value(profile, field)}
        numeric={!['name', 'movement', 'allergy'].includes(field)} multiline={['movement', 'allergy'].includes(field)}
        onChange={text => onChange({ ...profile, [field]: text })} />;
    })}
  </View>;
}

export const angles = ['front', 'side', 'back'] as const;
export const angleLabel = (angle: Photo['angle']) => angle === 'back' ? 'backAngle' : angle;

export function PhotoActions({ angle }: { angle: Photo['angle'] }) {
  const { t } = useTranslation();
  const { session, update } = useFit();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);

  function add(image: Parameters<typeof storePhoto>[1]) {
    if (!session) return;
    const photo = { id: uid(), angle, day: dayKey(), uri: storePhoto(session.id, image) };
    update(previous => ({ ...previous, photos: [...previous.photos, photo] }));
  }

  async function select() {
    setBusy(true);
    setError('');
    try {
      const image = await pickPhoto(false);
      if (image) add(image);
    } catch (failure) {
      setError((failure as Error).message === 'permission' ? 'permission' : 'error');
    } finally {
      setBusy(false);
    }
  }

  async function openCamera() {
    setError('');
    try {
      if (!(permission?.granted || (await requestPermission()).granted)) { setError('permission'); return; }
      setCameraReady(false);
      setCameraOpen(true);
    } catch { setError('error'); }
  }

  function closeCamera() {
    setCameraOpen(false);
    setCameraReady(false);
  }

  async function capture() {
    setBusy(true);
    try {
      const image = await camera.current?.takePictureAsync({ quality: 0.75 });
      if (image) { add(image); closeCamera(); }
    } catch { closeCamera(); setError('error'); }
    finally { setBusy(false); }
  }

  return <View style={styles.column}>
    <View style={styles.row}>
      {Platform.OS !== 'web' && <Button style={styles.grow} label={t('camera')} icon="camera-outline" tone="secondary" busy={busy} onPress={() => void openCamera()} />}
      <Button style={styles.grow} label={t('library')} icon="images-outline" tone="secondary" busy={busy} onPress={() => void select()} />
    </View>
    {cameraOpen && <Modal visible animationType="fade" onRequestClose={closeCamera}>
      <Screen>
        <View style={styles.spread}><Txt variant="heading">{t(angleLabel(angle))}</Txt>
          <IconButton name="close" label={t('cancel')} onPress={closeCamera} /></View>
        <CameraView ref={camera} style={{ height: 425, borderRadius: 16, overflow: 'hidden' }} facing="back"
          onCameraReady={() => setCameraReady(true)} onMountError={() => { closeCamera(); setError('error'); }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 90, left: angle === 'side' ? '35%' : '25%',
          right: angle === 'side' ? '35%' : '25%', height: 360, borderRadius: 65, borderWidth: 2, borderStyle: 'dashed', borderColor: color.green }} />
        <Txt variant="small">{t('photoHint')}</Txt>
        <Button label={t('camera')} icon="camera-outline" disabled={!cameraReady} busy={busy} onPress={() => void capture()} />
      </Screen>
    </Modal>}
    {Boolean(error) && <Txt style={{ color: color.error }}>{t(error)}</Txt>}
  </View>;
}

function Questionnaire() {
  const { t, i18n } = useTranslation();
  const { journal, update, updateAndSave, signOut } = useFit();
  const [invalid, setInvalid] = useState(false);
  const [exitError, setExitError] = useState(false);
  const [motion] = useState(() => new Animated.Value(1));
  const profile = journal.profile;
  const visible = steps.flatMap((step, index) => showsProfileStep(step, profile) ? [index] : []);
  const position = visible.findIndex(index => index >= Math.min(journal.stage, steps.length - 1));
  const index = visible[position];
  const step = steps[index];
  useEffect(() => {
    motion.setValue(0);
    const transition = Animated.timing(motion, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' });
    transition.start();
    return () => transition.stop();
  }, [index, motion]);

  function advance() {
    if (!validStep(step, profile)) { setInvalid(true); return; }
    setInvalid(false);
    if (step.id === 'plan') {
      update(previous => ({ ...previous, onboarded: true, setupDeferred: undefined, measurements: [...previous.measurements, measure(profile)] }));
      return;
    }
    update(previous => ({ ...previous, stage: visible[position + 1] }));
  }

  const targets = energy(profile);
  const workout = getWorkout(profile);
  return <Screen>
    <View style={styles.spread}>
      {position > 0 ? <IconButton name="arrow-back" label={t('back')} onPress={() => {
        setInvalid(false);
        update(previous => ({ ...previous, stage: visible[position - 1] }));
      }} /> : <IconButton name="log-out-outline" label={t('signOut')} onPress={() => {
        setExitError(false);
        void signOut().catch(() => setExitError(true));
      }} />}
      <Brand />
    </View>
    <Bar fraction={(position + 1) / visible.length} height={7} />
    <Txt variant="label">{t('step', { current: position + 1, total: visible.length })}</Txt>
    <Animated.View style={[styles.column, { opacity: motion, transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }] }]}>
      {step.id !== 'plan' && <Txt variant="heading">{t(step.id)}</Txt>}
      {step.id === 'photos' ? <>
        <Txt variant="small">{t('photoHint')}</Txt>
        {angles.map(angle => {
          const photo = journal.photos.filter(item => item.angle === angle).at(-1);
          return <Card key={angle}><Txt variant="section">{t(angleLabel(angle))}</Txt>
            {photo && <Image source={{ uri: photo.uri }} style={{ height: 160, width: '100%', borderRadius: 12 }} resizeMode="contain" />}
            <PhotoActions angle={angle} />
          </Card>;
        })}
      </> : step.id === 'plan' ? <>
        <LinearGradient colors={['#0B2728', color.surface, color.bg]} style={{ borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }}>
          <View style={[styles.center, { gap: spacing.sm }]}>
            <Icon name="checkmark-circle" size={62} tint={color.green} />
            <Txt variant="heading" style={{ textAlign: 'center' }}>{t('plan')}</Txt>
            <Txt variant="small" style={{ textAlign: 'center' }}>{t('planHint')}</Txt>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {([['barbell-outline', 'workout', color.blue], ['nutrition-outline', 'nutrition', color.green],
              ['stats-chart-outline', 'progress', color.green], ['body-outline', 'bodyScan', color.cyan]] as const).map(([icon, label, tint]) =>
              <View key={label} style={[styles.card, { flexBasis: '46%', flexGrow: 1, borderColor: tint, minHeight: 82 }]}>
                <Icon name={icon} tint={tint} size={28} /><Txt variant="small">{t(label)}</Txt>
              </View>)}
          </View>
        </LinearGradient>
        <Card><Txt>{t(workoutGuidance(profile))}</Txt>{workout && <Txt variant="small">{t(workout.title)}</Txt>}
          {targets && <Txt variant="small">{t('calorieTarget', { target: new Intl.NumberFormat(i18n.resolvedLanguage).format(targets.calories) })}</Txt>}
        </Card>
      </> : <StepForm step={step} profile={profile} onChange={next => update(previous => ({ ...previous, profile: next }))} />}
    </Animated.View>
    {invalid && <Txt style={{ color: color.error }}>{t(step.id === 'personal' ? 'adults' : 'invalid')}</Txt>}
    {exitError && <Txt style={{ color: color.error }}>{t('error')}</Txt>}
    <Button label={t(step.id === 'plan' ? 'finish' : 'next')} icon="arrow-forward" onPress={advance} />
    {['photos', 'allergies', 'physiology'].includes(step.id) && <Button label={t('skip')} tone="secondary" onPress={advance} />}
    {step.id !== 'plan' && <Button label={t('openJournalFirst')} tone="secondary" onPress={() => {
      void updateAndSave(previous => ({ ...previous, setupDeferred: true })).then(saved => {
        if (saved) router.replace({ pathname: '/nutrition', params: { mode: 'diary' } });
      });
    }} />}
  </Screen>;
}

export function Entry() {
  const { ready, language, session } = useFit();
  const hydrated = useHydrated();
  if (!hydrated || !ready) return <Screen><Brand /><ActivityIndicator color={color.green} /></Screen>;
  if (!language) return <Screen><View style={{ paddingVertical: 20 }}><Brand /></View>
    <Hero image={artwork.fitness} height={225}><Icon name="flash" size={44} tint={color.green} /></Hero><Languages />
  </Screen>;
  return session ? <Questionnaire /> : <Intro />;
}
