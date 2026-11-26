import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { useFit } from './state';

export const color = {
  bg: '#070D16', surface: '#0D1623', card: '#121E2C', green: '#73FF38', greenDark: '#35D95B',
  cyan: '#22D3EE', blue: '#3B82F6', purple: '#A78BFA', text: '#FFFFFF', muted: '#9CA9BA',
  border: '#233244', warning: '#FBBF24', error: '#FF7777',
};

export const spacing = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };
export const radius = { sm: 12, md: 18, lg: 24 };
export const typography = StyleSheet.create({
  heading: { fontSize: 32, lineHeight: 37, fontWeight: '800', letterSpacing: -0.95 },
  section: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.2 },
  action: { fontSize: 14, lineHeight: 19, fontWeight: '700' },
  navigation: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  number: { fontVariant: ['tabular-nums'] },
  readout: { fontSize: 26, lineHeight: 29, fontWeight: '800', letterSpacing: -0.65 },
});
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: spacing.xl, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  column: { gap: 10 },
  card: { backgroundColor: color.card, borderColor: color.border, borderWidth: 1, borderRadius: radius.md, padding: 15, gap: 10 },
  heading: { ...typography.heading, color: color.text },
  section: { ...typography.section, color: color.text },
  body: { ...typography.body, color: color.text },
  small: { ...typography.small, color: color.muted },
  label: { ...typography.label, color: color.muted },
  input: { color: color.text, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, borderRadius: radius.sm, minHeight: 50, paddingHorizontal: 13, paddingVertical: 10, fontSize: 16 },
  center: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
});

export type IconName = keyof typeof Ionicons.glyphMap;
export function Icon({ name, size = 22, tint = color.text }: { name: IconName; size?: number; tint?: string }) {
  return <Ionicons name={name} size={size} color={tint} aria-hidden={true} />;
}

export function feedback() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
}

export function Txt({ children, variant = 'body', style }: {
  children: ReactNode; variant?: 'heading' | 'section' | 'body' | 'small' | 'label'; style?: StyleProp<TextStyle>;
}) {
  return <Text accessibilityRole={variant === 'heading' || variant === 'section' ? 'header' : undefined} style={[styles[variant], style]}>{children}</Text>;
}

const subscribeToHydration = () => () => {};

export function useHydrated() {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  return Platform.OS !== 'web' || hydrated;
}

export function useScreenLayout() {
  const { width, fontScale } = useWindowDimensions();
  if (!useHydrated()) return { compact: false, columns: false };
  return { compact: width < 360 || fontScale >= 1.4, columns: width >= 768 && fontScale < 1.4 };
}

export function Screen({ children, tab = false, wide = false }: { children: ReactNode; tab?: boolean; wide?: boolean }) {
  const { t } = useTranslation();
  const { error, retrySave } = useFit();
  const { compact, columns } = useScreenLayout();
  return <SafeAreaView style={styles.page} edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
    <ScrollView keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, compact && { paddingHorizontal: 12 }, wide && columns && { maxWidth: 1080, paddingHorizontal: 28 }]}>
      {error === 'storageError' && <Card><Txt style={{ color: color.error }}>{t(error)}</Txt>
        <Button label={t('retrySave')} tone="secondary" onPress={retrySave} />
      </Card>}
      {children}
    </ScrollView>
  </SafeAreaView>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({ label, onPress, icon, tone = 'primary', disabled = false, busy = false, style }: {
  label: string; onPress: () => void; icon?: IconName; tone?: 'primary' | 'secondary' | 'danger' | 'apple' | 'google';
  disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const tint = tone === 'primary' || tone === 'google' ? '#071207' : tone === 'danger' ? color.error : color.text;
  const backgroundColor = tone === 'google' ? '#F1F4F8' : tone === 'apple' ? '#000000' : color.card;
  const borderColor = tone === 'apple' ? '#F1F4F8' : color.border;
  const inner = <>{busy ? <ActivityIndicator color={tint} /> : icon && <Icon name={icon} size={19} tint={tint} />}
    <Text style={[typography.action, { color: tint, textAlign: 'center', flexShrink: 1 }]}>{label}</Text></>;
  const surface: ViewStyle = { minHeight: 49, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 15, ...styles.row, justifyContent: 'center' };
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy}
    onPress={() => { feedback(); onPress(); }} style={({ pressed }) => [style, { opacity: disabled ? 0.46 : pressed ? 0.80 : 1 }]}>
    {tone === 'primary'
      ? <LinearGradient colors={[color.green, color.greenDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={surface}>{inner}</LinearGradient>
      : <View style={[surface, { backgroundColor, borderColor, borderWidth: 1 }]}>{inner}</View>}
  </Pressable>;
}

export function IconButton({ name, label, onPress, tint }: { name: IconName; label: string; onPress: () => void; tint?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { feedback(); onPress(); }}
    style={({ pressed }) => [styles.center, { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface, opacity: pressed ? 0.65 : 1 }]}>
    <Icon name={name} tint={tint} />
  </Pressable>;
}

export function Field({ label, value, onChange, numeric = false, multiline = false }: {
  label: string; value: string; onChange: (value: string) => void; numeric?: boolean; multiline?: boolean;
}) {
  return <View style={{ gap: 5 }}><Txt variant="small">{label}</Txt>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} keyboardType={numeric ? 'decimal-pad' : 'default'}
      multiline={multiline} style={[styles.input, multiline && { minHeight: 88, textAlignVertical: 'top' }]} maxLength={numeric ? 9 : 500}
      selectionColor={color.green} placeholderTextColor={color.muted} />
  </View>;
}

export function Selection({ title, description, image, icon, selected, onPress }: {
  title: string; description?: string; image?: ImageSourcePropType; icon?: IconName; selected: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={title} aria-checked={selected} onPress={() => { feedback(); onPress(); }}
    style={({ pressed }) => [styles.card, styles.spread, { borderColor: selected ? color.green : color.border, backgroundColor: selected ? '#132719' : color.card, opacity: pressed ? 0.7 : 1 }]}>
    <View style={[styles.row, styles.grow]}>
      {image ? <Image source={image} style={{ width: 50, height: 50, borderRadius: radius.sm }} resizeMode="cover" />
        : icon && <Icon name={icon} tint={selected ? color.green : color.muted} />}
      <View style={{ flex: 1, gap: 2 }}><Txt style={{ fontWeight: '700' }}>{title}</Txt>
        {description && <Txt variant="small">{description}</Txt>}
      </View>
    </View>
    <Icon name={selected ? 'checkbox' : 'square-outline'} tint={selected ? color.green : color.muted} size={20} />
  </Pressable>;
}

export function Segments<T extends string>({ options, selected, onChange }: { options: readonly T[]; selected: T; onChange: (name: T) => void }) {
  const { t } = useTranslation();
  return <View style={[styles.row, { backgroundColor: color.card, borderRadius: 18, gap: 4, padding: 4 }]}>
    {options.map(option => <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: option === selected }}
      onPress={() => { feedback(); onChange(option); }} style={{ flex: 1, borderRadius: 14, minHeight: 42, paddingHorizontal: 4, justifyContent: 'center', backgroundColor: option === selected ? color.green : 'transparent' }}>
      <Text style={[typography.label, { textAlign: 'center', color: option === selected ? color.bg : color.text }]}>{t(String(option))}</Text>
    </Pressable>)}
  </View>;
}

export function Bar({ fraction, tint = color.green, height = 6 }: { fraction: number; tint?: string; height?: number }) {
  const [animation] = useState(() => new Animated.Value(0));
  const target = Math.min(1, Math.max(0, fraction || 0));
  useEffect(() => {
    const transition = Animated.timing(animation, { toValue: target, duration: 270, useNativeDriver: false });
    transition.start();
    return () => transition.stop();
  }, [animation, target]);
  const width = animation.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
    style={{ height, borderRadius: height, overflow: 'hidden', backgroundColor: color.border }}>
    <Animated.View style={{ width, backgroundColor: tint, height, borderRadius: height }} />
  </View>;
}

export function Ring({ consumed, target, number }: { consumed: number; target?: number; number: (value: number) => string }) {
  const { t } = useTranslation();
  const circumference = 2 * Math.PI * 56;
  const fraction = target ? Math.max(0, Math.min(consumed / target, 1)) : 0;
  return <View style={[styles.center, { width: 135, height: 135 }]}>
    <Svg width={135} height={135} style={StyleSheet.absoluteFill}>
      <Defs><SvgGradient id="ring" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={color.green} /><Stop offset="1" stopColor="#16E789" /></SvgGradient></Defs>
      <Circle cx={67.5} cy={67.5} r={56} stroke="#223C32" strokeWidth={8} fill="none" />
      {fraction > 0 && <Circle cx={67.5} cy={67.5} r={56} stroke="url(#ring)" strokeWidth={8} fill="none"
        strokeDasharray={[circumference, circumference]} strokeDashoffset={circumference * (1 - fraction)} strokeLinecap="round" transform="rotate(-90 67.5 67.5)" />}
    </Svg>
    <Icon name="flame" tint={color.warning} size={19} />
    <Txt style={[typography.readout, typography.number]}>{number(consumed)}</Txt>
    <Txt variant="small" style={[typography.number, { fontSize: 10, lineHeight: 13, maxWidth: 90, textAlign: 'center' }]}>{target ? t('calorieTarget', { target: number(target) }) : t('calories')}</Txt>
  </View>;
}

export function Brand() {
  return <View accessible accessibilityLabel="FitVision AI" style={[styles.row, { gap: 6 }]}>
    <Icon name="flash" tint={color.green} size={27} />
    <Text style={{ color: color.text, fontSize: 23, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.9 }}>FitVision <Text style={{ color: color.green }}>AI</Text></Text>
  </View>;
}

export function Hero({ image, children, height = 205 }: { image?: ImageSourcePropType; children: ReactNode; height?: number }) {
  const content = <LinearGradient colors={['#07101828', '#071018EE']} style={{ minHeight: height, flex: 1, justifyContent: 'flex-end', padding: 19, gap: 8 }}>{children}</LinearGradient>;
  return <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#123428', borderWidth: 1, borderColor: color.border }}>
    {image && <Image source={image} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />}
    {content}
  </View>;
}

export function Chart({ values, tint = color.green, label }: { values: (number | undefined)[]; tint?: string; label: string }) {
  const max = Math.max(1, ...values.map(entry => entry ?? 0));
  return <View accessible accessibilityLabel={label} style={{ height: 84, flexDirection: 'row', alignItems: 'flex-end', gap: values.length > 10 ? 2 : 8 }}>
    {values.map((entry, index) => <View key={index} style={{ flex: 1, height: entry === undefined ? 3 : Math.max(3, 82 * entry / max), borderRadius: 5, backgroundColor: entry === undefined ? color.border : tint }} />)}
  </View>;
}
