import Constants from 'expo-constants';

const type = 'HKCategoryTypeIdentifierSleepAnalysis';

export async function requestSleep() {
  if (Constants.executionEnvironment === 'storeClient') return false;
  const health = await import('@kingstinct/react-native-healthkit');
  return health.isHealthDataAvailable() && await health.requestAuthorization({ toRead: [type] });
}

export async function readSleep(start: Date, end: Date) {
  const health = await import('@kingstinct/react-native-healthkit');
  const samples = await health.queryCategorySamples(type, { filter: { date: { startDate: start, endDate: end } }, limit: 0 });
  const asleep = new Set<number>([1, 3, 4, 5]);
  const ranges = samples.filter(sample => asleep.has(sample.value))
    .map(sample => [Math.max(start.getTime(), sample.startDate.getTime()), Math.min(end.getTime(), sample.endDate.getTime())])
    .filter(([from, to]) => from < to)
    .sort(([a], [b]) => a - b);
  let duration = 0;
  let through = start.getTime();
  for (const [from, to] of ranges) {
    duration += Math.max(0, to - Math.max(from, through));
    through = Math.max(through, to);
  }
  return duration > 0 ? Math.round(duration / 60_000) : undefined;
}
