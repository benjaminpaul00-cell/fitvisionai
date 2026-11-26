import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { syncReminders, supportsReminders } from '@/fit/reminders';
import { useFit } from '@/fit/state';
import { Card, IconButton, Screen, Segments, Selection, Txt, color, styles } from '@/fit/ui';
import type { ReminderCategory, ReminderFrequency } from '@/fit/model';

const categories: ReminderCategory[] = ['workout', 'meal', 'water', 'goal', 'weekly', 'measurement', 'achievement'];

export default function Reminders() {
  const { t } = useTranslation();
  const { ready, session, journal, update, language } = useFit();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!ready) return null;
  if (!session || (!journal.onboarded && !journal.setupDeferred)) return <Redirect href="/" />;

  async function apply(next: Partial<Record<ReminderCategory, boolean>>, frequency: ReminderFrequency) {
    if (busy || !supportsReminders) return;
    setBusy(true); setError('');
    try {
      if (!await syncReminders(next, language ?? 'en', journal.profile, true, frequency)) { setError('reminderPermission'); return; }
      update(previous => ({ ...previous, reminderPrefs: next, reminderFrequency: frequency }));
    } catch { setError('reminderUnavailable'); }
    finally { setBusy(false); }
  }

  return <Screen>
    <IconButton name="arrow-back" label={t('back')} onPress={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Txt variant="heading">{t('reminderSettings')}</Txt>
    <Card><Txt variant="small">{t('reminderPrivacy')}</Txt></Card>
    {!supportsReminders && <Card><Txt variant="small">{t('remindersRequireNative')}</Txt></Card>}
    {supportsReminders && categories.map(category => {
      const enabled = Boolean(journal.reminderPrefs?.[category]);
      const configurable = category === 'meal' || category === 'water' || category === 'goal';
      return <View key={category} style={styles.column}>
        <Selection title={t(`reminder_${category}`)}
          description={t(configurable && journal.reminderFrequency?.[category] === 'threeTimesWeekly' ? 'threeTimesWeeklyHint' : `reminder_${category}Hint`)}
          selected={enabled} onPress={() => void apply({ ...journal.reminderPrefs, [category]: !enabled }, journal.reminderFrequency ?? {})} />
        {configurable && enabled && <Segments options={['daily', 'threeTimesWeekly'] as const}
          selected={journal.reminderFrequency?.[category] ?? 'daily'}
          onChange={frequency => void apply(journal.reminderPrefs ?? {}, { ...journal.reminderFrequency, [category]: frequency })} />}
      </View>;
    })}
    {Boolean(error) && <Txt style={{ color: color.error }}>{t(error)}</Txt>}
    {busy && <ActivityIndicator color={color.green} />}
  </Screen>;
}
