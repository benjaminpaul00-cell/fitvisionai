import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { choices, energy, safety, uid } from './model';
import { restore } from './auth';
import { coachFact } from './coach-context';
import { aiEnabled, classifyCoachLocally, coachReply, converse } from './providers';
import { report } from './achievements';
import { useFit } from './state';
import { workoutGuidance } from './training';
import { Button, Card, Field, Icon, Screen, Txt, color, spacing, styles } from './ui';

function CoachAvatar({ size = 36 }: { size?: number }) {
  return <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: color.cyan, backgroundColor: '#102737' }]}>
    <Icon name="sparkles" size={size * 0.55} tint={color.cyan} />
  </View>;
}

export function Coach() {
  const { t } = useTranslation();
  const { journal, session, language, update } = useFit();
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [share, setShare] = useState(false);
  const conversationEnabled = aiEnabled && process.env.EXPO_PUBLIC_FITVISION_CONVERSATION === 'true' && !session?.preview;
  const mode = safety(journal.profile);
  const weekly = report(journal, 7);
  async function send(question = draft.trim()) {
    if (!session || mode !== 'standard' || !question || busy || question.length > 500) return;
    setBusy(true); setError('');
    const text = question;
    setPending(text); setDraft('');
    try {
      const fact = coachFact(text, journal);
      const conversation = conversationEnabled && share && classifyCoachLocally(text) !== 'medicalBoundary';
      let token = '';
      if (!fact && conversation) {
        const active = await restore().catch(() => undefined);
        if (active?.id === session.id) token = active.token;
      }
      if (!fact && conversation && !token) throw new Error('conversation unavailable');
      const messages = (journal.coachHistory ?? []).filter(turn => turn.reply.source === 'conversation' && turn.reply.answer).slice(-3)
        .flatMap(turn => [{ role: 'user' as const, content: turn.question.slice(0, 600) }, { role: 'assistant' as const, content: turn.reply.answer!.slice(0, 600) }]);
      const reply = fact ? { topic: fact.key === 'coachLoggedWorkouts' ? 'trainingHabits' as const : 'mealHabits' as const,
        source: 'local-rules' as const, fact } : conversation ? await converse(language ?? 'en', token,
          [...messages, { role: 'user', content: text }], {
            goal: choices(journal.profile, 'goals').join(', '),
            nutrition: JSON.stringify(journal.targets ?? energy(journal.profile) ?? {}),
            workoutHistory: `${weekly.workouts} workouts in the last 7 days`,
          }) : await coachReply(text, language ?? 'en', '');
      update(previous => ({ ...previous, coachHistory: [...(previous.coachHistory ?? []), { id: uid(), question: text, reply }].slice(-50) }));
    } catch { setError('coachLocalError'); }
    finally { setBusy(false); setPending(''); }
  }
  return <Screen tab>
    <View style={[styles.row, { justifyContent: 'center' }]}><CoachAvatar size={43} /><Txt variant="heading">{t('coach')}</Txt></View>
    <View style={[styles.row, { alignItems: 'flex-start' }]}>
      <CoachAvatar /><Card style={styles.grow}><Txt>{t('coachWelcome')}</Txt>
        {conversationEnabled ? <><Txt variant="small">{t('coachConsentDetails')}</Txt>
          <Button tone="secondary" label={t(share ? 'coachDisableSharing' : 'coachEnableSharing')} disabled={busy} onPress={() => setShare(current => !current)} /></>
          : <Txt variant="small">{t('coachConversationUnavailable')}</Txt>}
      </Card>
    </View>
    {mode !== 'standard' && <Card><Txt style={{ color: color.warning }}>{t(workoutGuidance(journal.profile))}</Txt></Card>}
    {weekly.activeDays > 0 && <Card>
      <Txt variant="section">{t('weeklyReport')}</Txt>
      <Txt variant="small">{t('coachJournalSummary', { days: weekly.activeDays, entries: weekly.foodEntries, workouts: weekly.workouts })}</Txt>
      <Button label={t('progress')} tone="secondary" onPress={() => router.push('/progress')} />
    </Card>}
    {(journal.coachHistory ?? []).map(turn => <View key={turn.id} style={styles.column}>
      <Card style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: '#1D39A0', borderBottomRightRadius: spacing.xs }}>
        <Txt>{turn.question}</Txt>
      </Card>
      <View style={[styles.row, { alignItems: 'flex-start' }]}><CoachAvatar />
        <Card style={{ flexShrink: 1, borderBottomLeftRadius: spacing.xs }}>
          <Txt variant="label">{t(turn.reply.source === 'conversation' ? 'coachConversationLabel' : turn.reply.source === 'server-classifier' ? 'coachRuleBasedAiClassified' : 'coachRuleBasedLocal')}</Txt>
          <Txt>{turn.reply.answer ?? (turn.reply.fact ? t(turn.reply.fact.key, { amount: 'amount' in turn.reply.fact
            ? new Intl.NumberFormat(language ?? 'en', { maximumFractionDigits: 1 }).format(turn.reply.fact.amount) : '' }) : t(turn.reply.topic))}</Txt>
          {(turn.reply.topic === 'mealHabits' || turn.reply.topic === 'hydrationHabits') &&
            <Button label={t('nutrition')} tone="secondary" onPress={() => router.push('/nutrition')} />}
          {turn.reply.topic === 'trainingHabits' && mode === 'standard' &&
            <Button label={t('workout')} tone="secondary" onPress={() => router.push('/workout')} />}
        </Card>
      </View>
    </View>)}
    {Boolean(pending) && <Card><Txt>{pending}</Txt></Card>}
    {!!journal.coachHistory?.length && <Button label={t('clearCoachHistory')} tone="secondary" disabled={busy}
      onPress={() => update(previous => ({ ...previous, coachHistory: [] }))} />}
    {Boolean(error) && <Txt style={{ color: color.warning }}>{t(error)}</Txt>}
    {session && mode === 'standard' ? <Card>
      {!journal.coachHistory?.length && <View style={styles.column}>
        <Button label={t('coachPromptMeals')} tone="secondary" disabled={busy} onPress={() => void send(t('coachPromptMealsText'))} />
        <Button label={t('coachPromptTraining')} tone="secondary" disabled={busy} onPress={() => void send(t('coachPromptTrainingText'))} />
        <Button label={t('coachPromptHabits')} tone="secondary" disabled={busy} onPress={() => void send(t('coachPromptHabitsText'))} />
      </View>}
      <Field label={t('ask')} value={draft} onChange={setDraft} multiline />
      <Button label={t('send')} icon="send-outline" busy={busy} disabled={!draft.trim() || draft.trim().length > 500} onPress={() => void send()} /></Card>
      : <Card><Txt variant="small">{t('coachUnavailable')}</Txt></Card>}
  </Screen>;
}
