import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Image, View } from 'react-native';
import { ProgressAchievements } from './progress-achievements';
import { AdBanner } from './ads';
import { deletePhoto } from './media';
import { energyEstimate, numeric, value, type Photo } from './model';
import { angleLabel, PhotoActions } from './onboarding';
import { useFit } from './state';
import { Button, Card, Chart, Icon, IconButton, Screen, Segments, Txt, color, radius, spacing, styles, typography } from './ui';

export function Progress() {
  const { t, i18n } = useTranslation();
  const { journal, update } = useFit();
  const [tab, setTab] = useState<'bodyScan' | 'stats' | 'goals' | 'achievements'>('bodyScan');
  const [angle, setAngle] = useState<Photo['angle']>('front');
  const [comparisonId, setComparisonId] = useState<string>();
  const [error, setError] = useState('');
  const photos = journal.photos.filter(photo => photo.angle === angle);
  const referencePhoto = photos.find(photo => photo.id === comparisonId) ?? photos[0];
  const latestPhoto = photos.length > 1 ? photos.at(-1) : undefined;
  const imperial = value(journal.profile, 'measurements') === 'imperial';
  const format = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 });
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' });
  const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`));
  const formatWeight = (kg: number) => `${format.format(imperial ? kg / 0.45359237 : kg)} ${imperial ? 'lb' : 'kg'}`;
  const formatLength = (cm: number) => `${format.format(imperial ? cm / 2.54 : cm)} ${imperial ? 'in' : 'cm'}`;
  const adjustment = energyEstimate(journal.profile)?.adjustment ?? 0;
  const latestMeasurement = journal.measurements.at(-1);
  const measurementPreview = [
    { label: 'weight', description: latestMeasurement?.kg === undefined ? '—' : formatWeight(latestMeasurement.kg) },
    { label: 'waist', description: latestMeasurement?.cm?.waist === undefined ? '—' : formatLength(latestMeasurement.cm.waist) },
    { label: 'hip', description: latestMeasurement?.cm?.hip === undefined ? '—' : formatLength(latestMeasurement.cm.hip) },
  ];

  function remove(photo: Photo) {
    Alert.alert(t('remove'), t('deletePhotoConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('remove'), style: 'destructive', onPress: () => {
        try {
          deletePhoto(photo.uri);
          update(previous => ({ ...previous, photos: previous.photos.filter(item => item.id !== photo.id) }));
        } catch { setError('error'); }
      } },
    ]);
  }

  return <Screen tab>
    <View style={styles.spread}><Txt variant="heading">{t('progress')}</Txt><Icon name="stats-chart-outline" tint={color.green} /></View>
    <Segments options={['bodyScan', 'stats', 'goals']} selected={tab === 'achievements' ? 'goals' : tab} onChange={setTab} />
    {tab === 'bodyScan' && <>
      <Txt variant="small">{t('photoHint')}</Txt>
      <Segments options={['front', 'side', 'backAngle'] as const} selected={angleLabel(angle)} onChange={item => setAngle(item === 'backAngle' ? 'back' : item)} />
      <View style={[styles.row, { alignItems: 'stretch', gap: spacing.xs }]}>
        {([referencePhoto, latestPhoto]).map((photo, index) => <Card key={index} style={[styles.grow, { padding: 8 }]}>
          {photo ? <Image source={{ uri: photo.uri }} style={{ height: 192, width: '100%', borderRadius: 12 }} resizeMode="contain" />
            : <View style={[styles.center, { height: 192, borderWidth: 1, borderStyle: 'dashed', borderColor: color.border, borderRadius: radius.sm, backgroundColor: color.surface }]}>
              <Icon name="body-outline" size={44} tint={color.cyan} />
            </View>}
          <Txt variant="small">{t(index === 0 ? 'before' : 'latest')}</Txt>
          {photo && <Txt variant="label">{formatDay(photo.day)}</Txt>}
        </Card>)}
      </View>
      {latestMeasurement && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {measurementPreview.map(item => <Card key={item.label} style={{ flexGrow: 1, gap: 3, padding: 9 }}>
          <Txt variant="small">{t(item.label)}</Txt><Txt style={[typography.number, { fontWeight: '700' }]}>{item.description}</Txt>
        </Card>)}
      </View>}
      {latestMeasurement && <Button label={t('measurementHistory')} tone="secondary" icon="stats-chart-outline" onPress={() => setTab('stats')} />}
      <Card><Txt variant="section">{t('addPhoto')}</Txt><PhotoActions angle={angle} /></Card>
      {Boolean(error) && <Txt style={{ color: color.error }}>{t(error)}</Txt>}
      {photos.length > 0 && <Card><Txt variant="section">{t('photoHistory')}</Txt>
        {[...photos].reverse().map(photo => <View key={photo.id} style={styles.spread}>
          <Image source={{ uri: photo.uri }} style={{ width: 56, height: 70, borderRadius: 9 }} resizeMode="contain" />
          <Txt style={styles.grow}>{formatDay(photo.day)}</Txt>
          {photo.id !== latestPhoto?.id && photos.length > 1 && <IconButton name="git-compare-outline"
            label={t('compareWithLatestPhoto', { date: formatDay(photo.day) })} onPress={() => setComparisonId(photo.id)} />}
          <IconButton name="trash-outline" label={t('remove')} onPress={() => remove(photo)} />
        </View>)}
      </Card>}
    </>}
    {tab === 'stats' && <Card><Txt variant="section">{t('measurementHistory')}</Txt>
      <Txt variant="small">{t('manualSource')}</Txt>
      {journal.measurements.length === 0 ? <Txt variant="small">{t('noMeasurements')}</Txt> : <>
        <Chart values={journal.measurements.slice(-14).map(item => item.kg)} label={t('weight')} tint={color.cyan} />
        {[...journal.measurements].reverse().map(measurement => <View key={measurement.id} style={{ gap: 4, paddingVertical: 7 }}>
          <View style={styles.spread}><Txt>{formatDay(measurement.day)}</Txt>{measurement.kg !== undefined && <Txt>{formatWeight(measurement.kg)}</Txt>}</View>
          {Object.entries(measurement.cm ?? {}).map(([key, amount]) => <View key={key} style={styles.spread}><Txt variant="small">{t(key)}</Txt><Txt variant="small">{formatLength(amount)}</Txt></View>)}
        </View>)}
      </>}
      <Button label={t('updateProfile')} icon="pencil-outline" onPress={() => router.push('/settings')} />
    </Card>}
    {tab === 'goals' && <Card><Txt variant="section">{t('goals')}</Txt>
      {(Array.isArray(journal.profile.goals) ? journal.profile.goals : []).map(goal => <View key={goal} style={styles.row}><Icon name="flag-outline" tint={color.green} /><Txt>{t(goal)}</Txt></View>)}
      {Boolean(value(journal.profile, 'targetWeight')) && <Txt variant="small">{t('targetWeight')} · {format.format(numeric(value(journal.profile, 'targetWeight')))} {imperial ? 'lb' : 'kg'}</Txt>}
      {Boolean(value(journal.profile, 'weeks')) && <Txt variant="small">{t('weeks')} · {format.format(numeric(value(journal.profile, 'weeks')))}</Txt>}
      {adjustment < 0 && <Txt variant="small">{t('projection', { amount: format.format(Math.abs(adjustment) * 7 / 7700 / (imperial ? 0.45359237 : 1)), unit: imperial ? 'lb' : 'kg' })}</Txt>}
      <Button label={t('updateProfile')} tone="secondary" onPress={() => router.push('/settings')} />
    </Card>}
    {tab === 'goals' && <Button label={t('achievements')} icon="trophy-outline" onPress={() => setTab('achievements')} />}
    {tab === 'achievements' && <ProgressAchievements />}
    {tab === 'stats' && <AdBanner />}
  </Screen>;
}
