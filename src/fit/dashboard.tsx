import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { artwork } from './artwork';
import { AdBanner } from './ads';
import { dayKey, daysEnding, energy, hasDeclaredFoodAllergy, safety, totals, value } from './model';
import { useFit } from './state';
import { useDailyHealth } from './daily-health';
import { getJournalWorkout, scheduled } from './training';
import { Bar, Brand, Button, Card, Chart, Hero, Icon, IconButton, Ring, Screen, Txt, color, feedback, spacing, styles, typography, useScreenLayout } from './ui';

export function Dashboard() {
  const { t, i18n } = useTranslation();
  const { journal, update } = useFit();
  const [day, setDay] = useState(new Date());
  const focused = useIsFocused();
  const { compact, columns } = useScreenLayout();
  const current = dayKey(day);
  const today = dayKey();
  const locale = i18n.resolvedLanguage ?? 'en';
  const number = (amount: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(amount);
  const liters = new Intl.NumberFormat(locale, { style: 'unit', unit: 'liter', unitDisplay: 'short', maximumFractionDigits: 2 });
  const entries = journal.foods.filter(food => food.day === current);
  const consumed = totals(entries);
  const targets = journal.targets ?? energy(journal.profile);
  const water = journal.water[current] ?? 0;
  const { steps, sleep } = useDailyHealth(current, focused && journal.readSteps === true, focused && journal.readSleep === true);
  const minutes = new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'short' });
  const hours = new Intl.NumberFormat(locale, { style: 'unit', unit: 'hour', unitDisplay: 'short' });
  const sleepLabel = sleep === undefined ? '—' : sleep < 60 ? minutes.format(sleep) :
    `${hours.format(Math.floor(sleep / 60))}${sleep % 60 ? ` ${minutes.format(sleep % 60)}` : ''}`;
  const workout = getJournalWorkout(journal, new Date());
  const mode = safety(journal.profile);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const calendar = daysEnding(new Date(), 7);
  const logged = new Set(journal.foods.map(food => food.day));
  let streak = 0;
  const cursor = new Date();
  if (!logged.has(today)) cursor.setDate(cursor.getDate() - 1);
  while (logged.has(dayKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  const planned = journal.planned.filter(item => item.day === current);
  const recipesAllowed = !hasDeclaredFoodAllergy(journal.profile) && value(journal.profile, 'preferences') === 'balanced';

  return <Screen tab wide>
    <View style={styles.spread}><Brand /><View style={styles.row}>
      <IconButton name="notifications-outline" label={t('notifications')} onPress={() => router.push('/notifications')} />
      <IconButton name="person-circle-outline" label={t('settings')} onPress={() => router.push('/settings')} />
    </View></View>
    <View><Txt variant="label" style={{ color: color.green }}>{t('overview')}</Txt>
      <Txt variant="heading">{t('greeting', { name: value(journal.profile, 'name') })}</Txt>
    </View>
    <View style={[styles.row, { gap: 4 }]}>
      {calendar.map(date => {
        const key = dayKey(date);
        const active = key === current;
        return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }}
          accessibilityLabel={new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(date)}
          onPress={() => { feedback(); setDay(date); }} style={[styles.center, styles.grow, { gap: 6, minHeight: 57 }]}>
          <Txt variant="small" style={{ fontSize: 10, color: active ? color.green : color.muted }}>{weekday.format(date)}</Txt>
          <View style={[styles.center, { width: 30, height: 30, borderRadius: 15, backgroundColor: active ? color.green : color.card }]}>
            <Txt style={{ color: active ? color.bg : color.text, fontWeight: '800', fontSize: 12 }}>{number(date.getDate())}</Txt>
          </View>
        </Pressable>;
      })}
    </View>
    <View style={{ flexDirection: columns ? 'row' : 'column', alignItems: columns ? 'flex-start' : 'stretch', gap: spacing.md }}>
      <View style={{ flex: columns ? 1 : undefined, minWidth: 0, gap: spacing.md }}>
        <Card style={{ flexDirection: compact ? 'column' : 'row', alignItems: 'center', gap: 13 }}>
          <Ring consumed={consumed.calories} target={targets?.calories} number={number} />
          <View style={{ flex: compact ? undefined : 1, alignSelf: compact ? 'stretch' : undefined, gap: 9 }}>
            {(['protein', 'carbs', 'fat'] as const).map((macro, index) => <View key={macro} style={{ gap: 3 }}>
              <View style={styles.spread}><Txt variant="small">{t(macro)}</Txt><Txt variant="label" style={typography.number}>{number(consumed[macro])}{targets ? ` / ${number(targets[macro])}` : ''} g</Txt></View>
              <Bar fraction={targets?.[macro] ? consumed[macro] / targets[macro] : 0} tint={[color.cyan, color.warning, '#FF6262'][index]} />
            </View>)}
            {!targets && <Button label={t('noTarget')} tone="secondary" onPress={() => router.push('/settings')} />}
          </View>
        </Card>
        <View style={[styles.row, { alignItems: 'stretch' }]}>
          {(['water', 'steps', 'sleep'] as const).map((kind, index) => <Card key={kind} style={[styles.center, styles.grow, { padding: 8, gap: 4 }]}>
            <Icon name={(['water', 'footsteps', 'moon'] as const)[index]} tint={[color.cyan, color.green, color.purple][index]} size={21} />
            <Txt variant="small">{t(kind)}</Txt>
            <Txt style={{ fontSize: 13, fontWeight: '800' }}>{kind === 'water' ? liters.format(water / 1000) : kind === 'sleep' ? sleepLabel : steps === undefined ? '—' : number(steps)}</Txt>
          </Card>)}
        </View>
        <View style={styles.row}>
          <Button style={styles.grow} label={t('addWater', { amount: number(250) })} icon="add" tone="secondary"
            onPress={() => update(previous => ({ ...previous, water: { ...previous.water, [current]: (previous.water[current] ?? 0) + 250 } }))} />
          {water > 0 && <IconButton name="remove" label={t('undoWater')} onPress={() => update(previous => ({
            ...previous, water: { ...previous.water, [current]: Math.max(0, (previous.water[current] ?? 0) - 250) },
          }))} />}
        </View>
        <View style={styles.row}>
          <Button style={styles.grow} label={t('foodManual')} icon="add" onPress={() => router.navigate({ pathname: '/nutrition', params: { mode: 'custom', day: current } })} />
          <Button style={styles.grow} label={t('coach')} icon="sparkles-outline" tone="secondary" onPress={() => router.push('/coach')} />
        </View>
        <Button label={t('scanFood')} icon="scan-outline" tone="secondary" onPress={() => router.navigate({ pathname: '/nutrition', params: { mode: 'scan', day: current } })} />
      </View>
      <View style={{ flex: columns ? 1 : undefined, minWidth: 0, gap: spacing.md }}>
        <Txt variant="section">{t('todayPlan')}</Txt>
        <Hero image={artwork.training} height={145}><Txt variant="section">{t(workout ? scheduled(day, journal.profile) ? workout.title : 'noWorkout' : 'workout')}</Txt>
          {!workout && <Txt variant="small">{t(mode)}</Txt>}
          <Button label={t('workout')} icon="barbell-outline" tone="secondary" onPress={() => router.push('/workout')} />
        </Hero>
        <Card><Txt variant="section">{t('mealPlan')}</Txt>
          <Button label={t('weeklyPlanTitle')} icon="calendar-outline" onPress={() => router.navigate({ pathname: '/nutrition', params: { mode: 'mealPlan', day: current } })} />
          {planned.length ? planned.map(food => <Txt key={food.id} variant="small">{food.name}</Txt>) : <Txt variant="small">{t('emptyPlan')}</Txt>}
        </Card>
        {recipesAllowed && <Hero image={artwork.food} height={165}><Txt variant="section">{t('salmon')}</Txt>
          <Button label={t('recipes')} tone="secondary" icon="restaurant-outline" onPress={() => router.push({ pathname: '/nutrition', params: { mode: 'recipes' } })} />
        </Hero>}
        <Card><Txt variant="section">{t('dailyGoals')}</Txt>
          {(['calories', 'protein', 'carbs', 'fat'] as const).map(key => <View key={key} style={styles.spread}><Txt variant="small">{t(key)}</Txt>
            <Txt variant="small">{number(consumed[key])}{targets ? ` / ${number(targets[key])}` : ''} {key === 'calories' ? 'kcal' : 'g'}</Txt></View>)}
        </Card>
        <Card><Txt variant="section">{t('weekly')}</Txt>
          <Chart label={t('calories')} values={calendar.map(date => {
            const key = dayKey(date);
            return logged.has(key) ? totals(journal.foods.filter(food => food.day === key)).calories : undefined;
          })} />
          <View style={styles.row}><Icon name="flame-outline" tint={color.green} /><Txt variant="small">{t('streak', { count: streak })}</Txt></View>
        </Card>
      </View>
    </View>
    <AdBanner />
  </Screen>;
}
