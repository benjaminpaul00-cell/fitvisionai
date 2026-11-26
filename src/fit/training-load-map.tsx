import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Button, Segments, Txt, color, styles } from './ui';

type Zone = [string, number, number, number, number];
const limbs: Zone[] = [
  ['shoulders', 31, 25, 12, 13], ['shoulders', 57, 25, 12, 13],
  ['arms', 25, 40, 12, 24], ['arms', 63, 40, 12, 24],
  ['legs', 38, 64, 11, 32], ['legs', 51, 64, 11, 32],
];
const maps: Record<'bodyFront' | 'bodyBack', Zone[]> = {
  bodyFront: [['chest', 42, 27, 16, 15], ['core', 42, 43, 16, 19], ...limbs],
  bodyBack: [['backMuscles', 42, 27, 16, 25], ['glutes', 39, 53, 22, 12], ...limbs],
};

export function TrainingLoadMap({ scores, lastTrained, recovery, onAdjust }: { scores: Map<string, number>; lastTrained: Map<string, string>; recovery: ReadonlyMap<string, number>; onAdjust: (group: string, percent: number) => void }) {
  const { t } = useTranslation();
  const [side, setSide] = useState<'bodyFront' | 'bodyBack'>('bodyFront');
  const [selected, setSelected] = useState('chest');
  const selectedPercent = recovery.get(selected) ?? 100;
  return <View style={styles.column}>
    <Segments options={['bodyFront', 'bodyBack']} selected={side} onChange={view => {
      setSide(view);
      setSelected(maps[view][0][0]);
    }} />
    <View style={{ width: 230, height: 270, alignSelf: 'center', backgroundColor: color.surface, borderRadius: 12 }}>
      <View style={{ position: 'absolute', left: '43%', top: '5%', width: '14%', height: '15%', backgroundColor: color.muted, borderRadius: 25 }} />
      <View style={{ position: 'absolute', left: '39%', top: '22%', width: '22%', height: '44%', backgroundColor: color.border, borderRadius: 18 }} />
      {maps[side].map(([group, x, y, width, height], index) => {
        const recent = (scores.get(group) ?? 0) > 0;
        const percent = recovery.get(group) ?? 100;
        return <Pressable key={index} accessibilityRole="button" accessibilityLabel={t(group)}
          accessibilityState={{ selected: group === selected }} onPress={() => setSelected(group)}
          hitSlop={3} style={{
            position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%`,
            borderRadius: 11, borderWidth: group === selected ? 2 : 1, borderColor: group === selected ? color.text : color.border,
            backgroundColor: percent < 45 ? color.warning : percent < 80 ? color.cyan : recent ? color.green : color.muted,
          }} />;
      })}
    </View>
    <Txt>{t(selected)} · {t((scores.get(selected) ?? 0) > 0 ? 'recentLoadRecorded' : 'recentLoadUnknown')}</Txt>
    <Txt>{t('estimatedRecoveryPercent', { percent: selectedPercent })}</Txt>
    <View style={styles.row}>
      <Button label={t('decreaseTrainingRecovery')} tone="secondary" disabled={selectedPercent === 0} onPress={() => onAdjust(selected, Math.max(0, selectedPercent - 10))} />
      <Button label={t('increaseTrainingRecovery')} tone="secondary" disabled={selectedPercent === 100} onPress={() => onAdjust(selected, Math.min(100, selectedPercent + 10))} />
    </View>
    {lastTrained.has(selected) && <Txt variant="small">{lastTrained.get(selected)}</Txt>}
    <Txt variant="small">{t('estimatedRecoveryHint')}</Txt>
  </View>;
}
