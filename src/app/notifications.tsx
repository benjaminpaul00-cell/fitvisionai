import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dayKey, energy } from '@/fit/model';
import { useFit } from '@/fit/state';
import { getWorkout, scheduled } from '@/fit/training';
import { Button, Card, Icon, IconButton, Screen, Txt, color } from '@/fit/ui';

export default function Notifications() {
  const { t } = useTranslation();
  const { ready, session, journal } = useFit();
  if (!ready) return null;
  if (!session || (!journal.onboarded && !journal.setupDeferred)) return <Redirect href="/" />;
  const now = new Date();
  const workout = scheduled(now, journal.profile) && getWorkout(journal.profile, journal.exerciseChoices);
  const upcoming = workout && !journal.workouts.includes(dayKey(now));
  const missingTarget = !journal.targets && !energy(journal.profile);
  return <Screen><IconButton name="arrow-back" label={t('back')} onPress={() => router.canGoBack() ? router.back() : router.replace('/home')} />
    <Txt variant="heading">{t('notifications')}</Txt>
    {upcoming && <Card><Icon name="barbell-outline" tint={color.green} /><Txt>{t(workout.title)}</Txt>
      <Button label={t('todayPlan')} tone="secondary" onPress={() => router.push('/workout')} />
    </Card>}
    {missingTarget && <Card><Icon name="flag-outline" tint={color.cyan} /><Txt>{t('targets')}</Txt>
      <Button label={t('noTarget')} tone="secondary" onPress={() => router.push('/settings')} />
    </Card>}
    {!upcoming && !missingTarget && <Card><Icon name="notifications-outline" tint={color.green} /><Txt>{t('noNotifications')}</Txt></Card>}
  </Screen>;
}
