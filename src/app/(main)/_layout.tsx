import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFit } from '@/fit/state';
import { Icon, color, typography, type IconName } from '@/fit/ui';

const tabs: [string, IconName][] = [['home', 'home-outline'], ['nutrition', 'nutrition-outline'], ['workout', 'barbell-outline'], ['progress', 'stats-chart-outline'], ['coach', 'sparkles-outline']];

export default function MainLayout() {
  const { t } = useTranslation();
  const { ready, session, journal } = useFit();
  const { bottom } = useSafeAreaInsets();
  if (!ready) return null;
  if (!session || (!journal.onboarded && !journal.setupDeferred)) return <Redirect href="/" />;
  return <Tabs screenOptions={{
    headerShown: false, sceneStyle: { backgroundColor: color.bg },
    tabBarActiveTintColor: color.green, tabBarInactiveTintColor: color.muted,
    tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border, height: 62 + bottom, paddingTop: 5, paddingBottom: Math.max(6, bottom) },
    tabBarLabelStyle: typography.navigation,
  }}>
    {tabs.map(([name, icon]) => <Tabs.Screen key={name} name={name} options={{
      title: t(name), tabBarIcon: ({ color: tint, size }) => <Icon name={icon} tint={String(tint)} size={Math.min(size, 22)} />,
    }} />)}
  </Tabs>;
}
