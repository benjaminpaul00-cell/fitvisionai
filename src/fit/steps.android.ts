import Constants from 'expo-constants';
import { androidHealth, requestAndroidHealth } from './android-health.android';

export const supportsDailySteps = Constants.executionEnvironment !== 'storeClient';
export const supportsSleep = supportsDailySteps;
export const requestSteps = () => requestAndroidHealth('Steps');

export async function readSteps(start: Date, end: Date) {
  const health = await androidHealth();
  if (!health) return;
  const permissions = await health.getGrantedPermissions();
  if (!permissions.some(permission => permission.accessType === 'read' && permission.recordType === 'Steps')) return;
  const data = await health.aggregateRecord({
    recordType: 'Steps', timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
  });
  return data.dataOrigins.length ? data.COUNT_TOTAL : undefined;
}
