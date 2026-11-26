import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { router } from 'expo-router';
import { restore } from './auth';
import { aiEnabled, requestWeeklyPlan, WeeklyPlanHttpError } from './providers';
import { useFit } from './state';
import { Button, Card, Txt, color, styles } from './ui';
import { mealCounts, sameWeeklyMenu, sameWeeklyPlanRequest, weeklyPlanRequest, type MealCount } from './weekly-meal-plan';
import { dayKey, hasDeclaredInjury, meals, type Meal, type Nutrients } from './model';

const nutrientKeys = ['calories', 'protein', 'carbs', 'fat'] as const;
const activeGenerations = new Set<string>();

export function WeeklyMealPlanPanel({ active }: { active: boolean }) {
  const { t, i18n } = useTranslation();
  const { journal, session, language, update, updateAndSave, error: storageError, retrySave } = useFit();
  const saved = journal.weeklyMealPlan;
  const [count, setCount] = useState<MealCount>(saved?.request.mealsPerDay ?? 4);
  const [day, setDay] = useState(0);
  const [recipe, setRecipe] = useState<number>();
  const [journalMeal, setJournalMeal] = useState<Meal>();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const refreshedSession = useRef<{ id: string; token: string } | undefined>(undefined);
  const [error, setError] = useState('');
  const [httpStatus, setHttpStatus] = useState<number>();
  const locale = language ?? 'en';
  const eligibility = weeklyPlanRequest(journal, locale, count);
  const request = eligibility.request;
  const configured = aiEnabled && session && !session.preview;
  const current = saved && request && sameWeeklyPlanRequest(saved.request, request);
  const visible = saved && request ? saved : undefined;
  const selectedDay = visible?.plan.days[day];
  const number = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 });
  const format = (amount: number) => number.format(amount);

  async function generate() {
    if (!configured || !request || busyRef.current) return;
    if (activeGenerations.has(session.id)) {
      setHttpStatus(undefined);
      setError('weeklyPlanAlreadyRunning');
      return;
    }
    activeGenerations.add(session.id);
    busyRef.current = true;
    setBusy(true);
    setError('');
    setHttpStatus(undefined);
    try {
      async function refreshToken() {
        const refreshed = await restore();
        if (!refreshed || refreshed.id !== session?.id) throw new Error('weeklyPlanUnavailable');
        if (!refreshed.token) throw new Error('weeklyPlanNetwork');
        refreshedSession.current = { id: refreshed.id, token: refreshed.token };
        return refreshed.token;
      }
      const cachedToken = refreshedSession.current?.id === session.id ? refreshedSession.current.token : session.token;
      const token = cachedToken || await refreshToken();
      const plan = await requestWeeklyPlan(request, token).catch(async failure => {
        // Firebase rejects this request before any generation begins.
        if (!cachedToken || !(failure instanceof WeeklyPlanHttpError) || !failure.sessionRejected) throw failure;
        return requestWeeklyPlan(request, await refreshToken());
      });
      if (saved && sameWeeklyPlanRequest(saved.request, request) && sameWeeklyMenu(saved.plan, plan)) {
        setError('weeklyPlanSameMenu');
        return;
      }
      const createdAt = new Date().toISOString();
      const persisted = await updateAndSave(previous => {
        const latest = weeklyPlanRequest(previous, request.locale, request.mealsPerDay).request;
        if (!latest || !sameWeeklyPlanRequest(latest, request)) return previous;
        return { ...previous, weeklyMealPlan: { request, plan, createdAt } };
      });
      if (!persisted) {
        setError('weeklyPlanSavePending');
        return;
      }
      setDay(0);
      setRecipe(undefined);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : '';
      if (failure instanceof WeeklyPlanHttpError) setHttpStatus(failure.status);
      setError(['weeklyPlanUnavailable', 'weeklyPlanRate', 'weeklyPlanTimeout', 'weeklyPlanServerTimeout', 'weeklyPlanAlreadyRunning', 'weeklyPlanNetwork', 'weeklyPlanInvalid'].includes(message)
        ? message : 'weeklyPlanFailed');
    } finally {
      activeGenerations.delete(session.id);
      busyRef.current = false;
      setBusy(false);
    }
  }

  function nutrition(nutrients: Nutrients) {
    return nutrientKeys.map(key => (
      <View key={key} style={styles.spread}>
        <Txt variant="small">{t(key)}</Txt>
        <Txt>{format(nutrients[key])} {key === 'calories' ? 'kcal' : 'g'}</Txt>
      </View>
    ));
  }

  if (!active) return null;
  const profileSections = eligibility.error === 'weeklyPlanScreening' ? ['medical', 'screening', 'injuries', ...(hasDeclaredInjury(journal.profile) ? ['injuryStatus'] : [])]
    : eligibility.error === 'weeklyPlanRestrictions' ? ['preferences', 'allergies']
    : ['physiology', 'activity', 'measurements', 'personal', 'goals', 'targets'];

  return <>
    <Card>
      <Txt variant="section">{t('weeklyPlanTitle')}</Txt>
        {eligibility.error && <>
          <Txt variant="small">{t(eligibility.error)}</Txt>
          {eligibility.error === 'weeklyPlanTargetsNeeded' && <Txt variant="small">{t('nutritionProfileNeeded')}</Txt>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {profileSections.map(section => <Button key={section} label={t(section)} tone="secondary"
              onPress={() => router.push({ pathname: '/settings', params: { section } })} />)}
          </View>
        </>}
        {request && <>
          <Txt variant="section">{t('targets')}</Txt>
          {nutrition(request.targets)}
          <Txt variant="label">{t('weeklyPlanMealCount')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {mealCounts.map(option => <Button key={option} label={format(option)} disabled={busy}
              tone={option === count ? 'primary' : 'secondary'} onPress={() => setCount(option)} />)}
          </View>
          {saved && !current && <Txt variant="small">{t('weeklyPlanDifferent')}</Txt>}
          {configured ? <Button label={t(saved ? 'weeklyPlanRegenerate' : 'weeklyPlanGenerate')} busy={busy}
            disabled={busy} onPress={() => void generate()} />
            : <Txt variant="small">{t('weeklyPlanUnavailable')}</Txt>}
        </>}
        {busy && <View accessibilityLiveRegion="polite">
          <Txt variant="small">{t('weeklyPlanLoading')}</Txt>
        </View>}
        {!!error && <View accessibilityLiveRegion="polite"><Txt style={{ color: color.error }}>
          {t(error)}{httpStatus ? ` (HTTP ${httpStatus})` : ''}
        </Txt></View>}
        {storageError === 'storageError' && <Button label={t('retrySave')} onPress={retrySave} tone="secondary" />}
    </Card>
    {visible && selectedDay && <>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {visible.plan.days.map((_, index) => <Button key={index} label={t('weeklyPlanDay', { day: index + 1 })}
            tone={index === day ? 'primary' : 'secondary'} onPress={() => { setDay(index); setRecipe(undefined); }} />)}
        </View>
        {nutrition(selectedDay.totals)}
      </Card>
      {selectedDay.meals.map((meal, index) => <Card key={index}>
        <Button label={meal.name} tone="secondary" onPress={() => {
          setJournalMeal(undefined);
          setRecipe(current => current === index ? undefined : index);
        }} />
        {nutrition(meal.nutrition)}
        {recipe === index && <>
          <Txt variant="section">{t('recipeIngredients')}</Txt>
          {meal.ingredients.map((ingredient, position) => <Txt key={position}>{ingredient.name} · {format(ingredient.grams)} g</Txt>)}
          <Txt variant="section">{t('recipePreparation')}</Txt>
          {meal.instructions.map((instruction, position) => <Txt key={position}>{position + 1}. {instruction}</Txt>)}
          <Txt variant="label">{t('weeklyPlanLogToday')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {meals.map(kind => <Button key={kind} label={t(kind)} tone={kind === journalMeal ? 'primary' : 'secondary'} onPress={() => setJournalMeal(kind)} />)}
          </View>
          <Button label={t('logMeal')} disabled={!journalMeal || journal.foods.some(food => food.id === `weekly:${visible.createdAt}:${day}:${index}:${dayKey()}`)} onPress={() => {
            if (!journalMeal) return;
            const today = dayKey();
            const id = `weekly:${visible.createdAt}:${day}:${index}:${today}`;
            update(previous => {
              if (previous.weeklyMealPlan?.createdAt !== visible.createdAt ||
                previous.foods.some(food => food.id === id) ||
                !weeklyPlanRequest(previous, locale, visible.request.mealsPerDay).request) return previous;
              return { ...previous, foods: [...previous.foods, { ...meal.nutrition, id, name: meal.name,
                grams: meal.ingredients.reduce((sum, ingredient) => sum + ingredient.grams, 0),
                meal: journalMeal, day: today, source: 'weekly-plan' }] };
            });
          }} />
        </>}
      </Card>)}
    </>}
  </>;
}
