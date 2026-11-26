import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { FitProvider } from '@/fit/state';
import { color } from '@/fit/ui';
import { configureReminders } from '@/fit/reminders';

configureReminders();

export default function Layout() {
  return <ThemeProvider value={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: color.bg, card: color.surface, primary: color.green } }}>
    <FitProvider><StatusBar style="light" /><Stack screenOptions={{ headerShown: false, animation: 'fade' }} /></FitProvider>
  </ThemeProvider>;
}
