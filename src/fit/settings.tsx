import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, View } from 'react-native';
import { AdPrivacy } from './ads';
import { exportPersonalData } from './export-data';
import { deletePhotoFolder } from './media';
import { energy, measure, numeric, showsProfileStep, steps, validStep, value, type Nutrients, type Profile, type Step } from './model';
import { Languages, StepForm } from './onboarding';
import { useFit } from './state';
import { requestSteps, supportsDailySteps, supportsSleep } from './steps';
import { requestSleep } from './sleep';
import { Button, Card, Field, IconButton, Screen, Txt, color, styles } from './ui';

const profileSteps = steps.filter(step => step.id !== 'plan' && step.id !== 'photos');
const targetsKeys = ['calories', 'protein', 'carbs', 'fat'] as const;

export function Settings() {
  const { t } = useTranslation();
  const { ready, session, journal, update, signOut, language } = useFit();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [editing, setEditing] = useState<Step | undefined>(() => profileSteps.find(step => step.id === section));
  const [draft, setDraft] = useState<Profile>(journal.profile);
  const [target, setTarget] = useState<Partial<Record<keyof Nutrients, string>>>(() => {
    const current = journal.targets ?? energy(journal.profile);
    return Object.fromEntries(targetsKeys.map(key => [key, current ? String(current[key]) : '']));
  });
  const [targetOpen, setTargetOpen] = useState(section === 'targets');
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [info, setInfo] = useState<'help' | 'aboutFitVision'>();
  if (!ready) return null;
  if (!session || (!journal.onboarded && !journal.setupDeferred)) return <Redirect href="/" />;

  async function exit(remove: boolean) {
    setBusy(true); setMessage('');
    try { if (await signOut(remove)) router.replace('/'); }
    catch { setMessage('error'); }
    finally { setBusy(false); }
  }

  function removePhotos() {
    if (!session) return;
    const id = session.id;
    Alert.alert(t('deleteBodyPhotos'), t('deleteBodyPhotosConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('remove'), style: 'destructive', onPress: () => {
        void deletePhotoFolder(id)
          .then(() => update(previous => ({ ...previous, photos: [] })))
          .catch(() => setMessage('error'));
      } },
    ]);
  }

  function saveProfile() {
    if (!editing || !validStep(editing, draft)) { setMessage('invalid'); return; }
    update(previous => ({ ...previous, profile: draft, measurements: editing.id === 'measurements' ? [...previous.measurements, measure(draft)] : previous.measurements }));
    setEditing(undefined); setMessage('');
  }

  function saveTargets() {
    const calories = numeric(target.calories ?? '');
    const protein = numeric(target.protein ?? '');
    const carbs = numeric(target.carbs ?? '');
    const fat = numeric(target.fat ?? '');
    if (!(calories >= 1600 && calories <= 6000 && protein > 0 && carbs > 0 && fat > 0 && Math.abs((protein * 4 + carbs * 4 + fat * 9) / calories - 1) <= 0.20)) {
      setMessage('invalid'); return;
    }
    update(previous => ({ ...previous, targets: { calories, protein, carbs, fat } }));
    setTargetOpen(false); setMessage('');
  }

  return <Screen>
    <View style={styles.row}><IconButton name="arrow-back" label={t('back')} onPress={() => router.canGoBack() ? router.back() : router.replace('/home')} />
      <Txt variant="heading">{t('settings')}</Txt></View>
    {Boolean(message) && <Txt style={{ color: color.error }}>{t(message)}</Txt>}
    <Languages />
    {!journal.onboarded && <Button label={t('resumeSetup')} onPress={() => router.push({ pathname: '/', params: { setup: '1' } })} />}
    <Card><Txt variant="section">{t('updateProfile')}</Txt>
      {!editing && !!value(journal.profile, 'targetWeight').trim() && <Txt variant="small">
        {t('targetWeight')} · {value(journal.profile, 'targetWeight')} {value(journal.profile, 'measurements') === 'imperial' ? 'lb' : 'kg'}
      </Txt>}
      {editing ? <>
        <Txt variant="section">{t(editing.id)}</Txt>
        <StepForm step={editing} profile={draft} onChange={setDraft} />
        <View style={styles.row}><Button style={styles.grow} label={t('cancel')} tone="secondary" onPress={() => { setEditing(undefined); setMessage(''); }} />
          <Button style={styles.grow} label={t('save')} onPress={saveProfile} /></View>
      </> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {profileSteps.filter(step => showsProfileStep(step, journal.profile)).map(step => <Button key={step.id} label={t(step.id)} tone="secondary" onPress={() => { setDraft(journal.profile); setEditing(step); setMessage(''); }} />)}
      </View>}
    </Card>
    <Card><Txt variant="section">{t('targets')}</Txt><Txt variant="small">{t('targetHint')}</Txt>
      {!targetOpen && (() => {
        const current = journal.targets ?? energy(journal.profile);
        return current ? <Txt>{t('calorieTarget', { target: current.calories })}</Txt> : <Txt variant="small">{t('nutritionProfileNeeded')}</Txt>;
      })()}
      {targetOpen ? <>
        {targetsKeys.map(key => <Field key={key} label={t(key)} numeric value={target[key] ?? ''} onChange={text => setTarget(previous => ({ ...previous, [key]: text }))} />)}
        <View style={styles.row}><Button style={styles.grow} label={t('cancel')} tone="secondary" onPress={() => { setTargetOpen(false); setMessage(''); }} />
          <Button style={styles.grow} label={t('save')} onPress={saveTargets} /></View>
      </> : <Button label={t('edit')} tone="secondary" onPress={() => {
        const current = journal.targets ?? energy(journal.profile);
        setTarget(Object.fromEntries(targetsKeys.map(key => [key, current ? String(current[key]) : ''])));
        setTargetOpen(true);
      }} />}
      {journal.targets && <Button label={t('resetTargets')} tone="secondary" onPress={() => {
        update(previous => ({ ...previous, targets: undefined })); setTargetOpen(false); setMessage('');
      }} />}
    </Card>
    {(supportsDailySteps || supportsSleep) && <Card>
      <Txt variant="section">{t('healthData')}</Txt><Txt variant="small">{t('healthDataPrivacy')}</Txt>
      {([
        { available: supportsDailySteps, preference: 'readSteps', request: requestSteps, enable: 'enableSteps', disable: 'disableSteps' },
        { available: supportsSleep, preference: 'readSleep', request: requestSleep, enable: 'enableSleep', disable: 'disableSleep' },
      ] as const).filter(item => item.available).map(({ preference, request, enable, disable }) =>
        <Button key={preference} label={t(journal[preference] ? disable : enable)} tone="secondary" onPress={() => {
          setMessage('');
          if (journal[preference]) {
            update(previous => ({ ...previous, [preference]: false }));
            return;
          }
          void request().then(granted => {
            if (granted) update(previous => ({ ...previous, [preference]: true }));
            else setMessage('healthDataUnavailable');
          }).catch(() => setMessage('healthDataUnavailable'));
        }} />)}
    </Card>}
    <Card><Txt variant="section">{t('privacy')}</Txt><Txt variant="small">{t('privacyDetails')}</Txt><AdPrivacy /></Card>
    <Button label={t('exportData')} tone="secondary" busy={exporting} disabled={exporting || busy} onPress={() => {
      setExporting(true); setMessage('');
      void exportPersonalData(journal, language ?? 'en')
        .then(shared => { if (!shared) setMessage('exportUnavailable'); })
        .catch(() => setMessage('exportUnavailable'))
        .finally(() => setExporting(false));
    }} />
    <Button label={t('reminderSettings')} tone="secondary" onPress={() => router.push('/reminders')} />
    {!!journal.photos.length && <Button label={t('deleteBodyPhotos')} tone="danger" onPress={removePhotos} />}
    <Card>
      <Button label={t('help')} tone="secondary" onPress={() => setInfo(current => current === 'help' ? undefined : 'help')} />
      {info === 'help' && <Txt variant="small">{t('helpDetails')}</Txt>}
      <Button label={t('aboutFitVision')} tone="secondary" onPress={() => setInfo(current => current === 'aboutFitVision' ? undefined : 'aboutFitVision')} />
      {info === 'aboutFitVision' && <Txt variant="small">{t('aboutFitVisionDetails')}</Txt>}
      {([
        ['termsOfService', process.env.EXPO_PUBLIC_FITVISION_TERMS_URL],
        ['privacyPolicy', process.env.EXPO_PUBLIC_FITVISION_PRIVACY_URL],
      ] as const).filter(([, url]) => url?.startsWith('https://')).map(([label, url]) =>
        <Button key={label} label={t(label)} tone="secondary" onPress={() => {
          if (url) void Linking.openURL(url).catch(() => setMessage('error'));
        }} />)}
    </Card>
    <Button label={t('signOut')} tone="secondary" busy={busy} onPress={() => void exit(false)} />
    {deleting ? <Card><Txt>{t('deleteConfirm')}</Txt>
      <Button label={t('deleteData')} tone="danger" busy={busy} onPress={() => void exit(true)} />
      <Button label={t('cancel')} tone="secondary" disabled={busy} onPress={() => setDeleting(false)} />
    </Card> : <Button label={t('deleteData')} tone="danger" onPress={() => setDeleting(true)} />}
  </Screen>;
}
