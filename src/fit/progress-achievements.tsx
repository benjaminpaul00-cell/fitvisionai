import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useFullscreenAd } from './ads';
import { achievements, challengeProgress, currentLoggingStreak, report, startChallenge } from './achievements';
import { dayKey, numeric, type ChallengeKind } from './model';
import { useFit } from './state';
import { Bar, Button, Card, Field, Icon, Segments, Txt, color, styles } from './ui';

const celebration = FadeIn.duration(350).reduceMotion(ReduceMotion.System);

export function ProgressAchievements() {
  const { t, i18n } = useTranslation();
  const { journal, update } = useFit();
  const [period, setPeriod] = useState<'weeklyReport' | 'monthlyReport'>('weeklyReport');
  const [duration, setDuration] = useState<7 | 14 | 30>(7);
  const [kind, setKind] = useState<ChallengeKind>('consistencyChallenge');
  const [extended, setExtended] = useState(false);
  const [editing, setEditing] = useState(false);
  const [weekly, setWeekly] = useState('');
  const [monthly, setMonthly] = useState('');
  const rewarded = useFullscreenAd('rewarded');
  const challenge = challengeProgress(journal);
  const activeKind = journal.consistencyChallenge?.kind ?? 'consistencyChallenge';
  const displayedKind = challenge && !challenge.completed && !challenge.expired ? activeKind : kind;
  const badges = achievements(journal);
  const level = 1 + Math.floor(badges.filter(badge => badge.earned).length / 2) +
    (journal.challengeHistory ?? []).filter(entry => entry.completed).length + Number(Boolean(challenge?.completed));
  const summary = report(journal, period === 'weeklyReport' ? 7 : 30);
  const extendedSummary = extended ? report(journal, 90) : undefined;
  const format = new Intl.NumberFormat(i18n.resolvedLanguage);
  const challengeKinds: ChallengeKind[] = ['consistencyChallenge', 'workoutChallenge', 'waterChallenge', 'mobilityChallenge', 'mealChallenge'];
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  const weeklyGoal = journal.loggingGoals?.[7] ?? 4;
  const monthlyGoal = journal.loggingGoals?.[30] ?? 16;
  const proposed = [numeric(weekly), numeric(monthly)];
  const validGoals = proposed.every((goal, index) => Number.isInteger(goal) && goal >= 1 && goal <= (index === 0 ? 7 : 30));
  const goalRows = [
    { label: 'dailyLoggingGoal', days: 1, target: 1 },
    { label: 'weeklyLoggingGoal', days: 7, target: weeklyGoal },
    { label: 'monthlyLoggingGoal', days: 30, target: monthlyGoal },
  ];

  return <>
    <Card>
      <Txt variant="section">{t('loggingGoals')}</Txt>
      {goalRows.map(({ label, days, target }) => {
        const progress = days === summary.days ? summary.activeDays : report(journal, days).activeDays;
        return <View key={label} style={styles.column}>
          <View style={styles.spread}><Txt style={styles.grow}>{t(label)}</Txt><Txt>{format.format(progress)} / {format.format(target)}</Txt></View>
          <Bar fraction={progress / target} />
        </View>;
      })}
      {editing ? <>
        <Field label={t('weeklyLoggingGoal')} value={weekly} onChange={setWeekly} numeric />
        <Field label={t('monthlyLoggingGoal')} value={monthly} onChange={setMonthly} numeric />
        <Button label={t('save')} disabled={!validGoals} onPress={() => {
          update(previous => ({ ...previous, loggingGoals: { 7: proposed[0], 30: proposed[1] } }));
          setEditing(false);
        }} />
        <Button label={t('cancel')} tone="secondary" onPress={() => setEditing(false)} />
      </> : <Button label={t('edit')} tone="secondary" onPress={() => {
        setWeekly(String(weeklyGoal));
        setMonthly(String(monthlyGoal));
        setEditing(true);
      }} />}
    </Card>
    <Card>
      <Txt variant="section">{t(displayedKind)}</Txt>
      <Txt variant="small">{t(displayedKind === 'consistencyChallenge' ? 'consistencyHint' : `${displayedKind}Hint`)}</Txt>
      {challenge && <>
        {challenge.completed ? <Animated.View entering={celebration} style={styles.row} accessibilityLiveRegion="polite">
          <Icon name="trophy" tint={color.green} /><Txt>{t('challengeCompleted')}</Txt>
        </Animated.View> : <Txt>{t(challenge.expired ? 'challengeEnded' : 'challengeDaysLeft', { count: challenge.daysRemaining })}</Txt>}
        <Bar fraction={challenge.progress / challenge.target} />
        <Txt variant="small">{format.format(challenge.progress)} / {format.format(challenge.target)}</Txt>
      </>}
      {(!challenge || challenge.completed || challenge.expired) && <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {challengeKinds.map(option => <Button key={option} label={t(option)} tone={kind === option ? 'primary' : 'secondary'}
            onPress={() => setKind(option)} />)}
        </View>
        <View style={styles.row}>
          {([7, 14, 30] as const).map(days => <Button key={days} label={format.format(days)}
            tone={duration === days ? 'primary' : 'secondary'} onPress={() => setDuration(days)} />)}
        </View>
        <Button label={t('startConsistencyChallenge', { count: duration })} onPress={() => {
          update(previous => {
            const progress = challengeProgress(previous);
            if (progress && !progress.completed && !progress.expired) return previous;
            return {
              ...previous,
              challengeHistory: previous.consistencyChallenge
                ? [...(previous.challengeHistory ?? []), { ...previous.consistencyChallenge, completed: Boolean(progress?.completed) }]
                : previous.challengeHistory,
              consistencyChallenge: startChallenge(duration, kind),
            };
          });
        }} />
      </>}
    </Card>
    {!!journal.challengeHistory?.length && <Card>
      <Txt variant="section">{t('challengeHistory')}</Txt>
      {[...journal.challengeHistory].reverse().map((entry, index) => <View key={index} style={styles.spread}>
        <View style={styles.grow}>
          <Txt>{t(entry.kind ?? 'consistencyChallenge')}</Txt>
          <Txt variant="small">{date.format(new Date(`${entry.startedOn}T12:00:00`))}</Txt>
        </View>
        <Txt variant="small">{t((entry.completed ?? challengeProgress(journal, dayKey(), entry)?.completed) ? 'challengeCompleted' : 'challengeEnded')}</Txt>
      </View>)}
    </Card>}
    <Card>
      <Txt variant="section">{t('achievements')}</Txt>
      <Txt variant="label" style={{ color: color.green }}>{t('achievementLevel', { count: level })}</Txt>
      {badges.map(badge => <View key={badge.id} style={styles.spread}>
        <Icon name={badge.earned ? 'trophy' : 'trophy-outline'} tint={badge.earned ? color.green : color.muted} />
        <Txt style={styles.grow}>{t(badge.id)}</Txt>
        <Txt variant="small">{format.format(Math.min(badge.progress, badge.target))} / {format.format(badge.target)}</Txt>
      </View>)}
    </Card>
    <Card>
      <Segments options={['weeklyReport', 'monthlyReport']} selected={period} onChange={setPeriod} />
      {([
        ['loggingStreak', currentLoggingStreak(journal)],
        ['reportActiveDays', summary.activeDays],
        ['reportMeals', summary.foodEntries],
        ['reportWorkouts', summary.workouts],
        ['reportWater', summary.waterMl],
      ] as const).map(([label, amount]) => <View key={label} style={styles.spread}>
        <Txt style={styles.grow}>{t(label)}</Txt><Txt>{format.format(amount)}</Txt>
      </View>)}
    </Card>
    {extendedSummary ? <Card>
      <Txt variant="section">{t('extendedReport')}</Txt>
      <Txt>{t('reportActiveDays')} · {format.format(extendedSummary.activeDays)}</Txt>
      <Txt>{t('reportMeals')} · {format.format(extendedSummary.foodEntries)}</Txt>
      <Txt>{t('reportWorkouts')} · {format.format(extendedSummary.workouts)}</Txt>
      <Txt>{t('reportWater')} · {format.format(extendedSummary.waterMl)}</Txt>
    </Card> : rewarded.status !== 'unavailable' && <Button tone="secondary"
      label={t(rewarded.status === 'ready' ? 'watchForExtendedReport' : 'loadingAdvertisement')}
      disabled={rewarded.status !== 'ready'} onPress={() => rewarded.show(() => setExtended(true))} />}
  </>;
}
