import { androidHealth, requestAndroidHealth } from './android-health.android';

export const requestSleep = () => requestAndroidHealth('SleepSession');

export async function readSleep(start: Date, end: Date) {
  const health = await androidHealth();
  if (!health) return;
  const permissions = await health.getGrantedPermissions();
  if (!permissions.some(permission => permission.accessType === 'read' && permission.recordType === 'SleepSession')) return;
  const data = await health.aggregateRecord({
    recordType: 'SleepSession', timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
  });
  return data.dataOrigins.length ? Math.round(data.SLEEP_DURATION_TOTAL / 60) : undefined;
}
