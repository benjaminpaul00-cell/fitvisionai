import { Redirect, useLocalSearchParams } from 'expo-router';
import { Entry } from '@/fit/onboarding';
import { useFit } from '@/fit/state';

export default function Index() {
  const { ready, session, journal } = useFit();
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  if (ready && session && (journal.onboarded || (journal.setupDeferred && setup !== '1'))) return <Redirect href="/home" />;
  return <Entry />;
}
