import Constants from 'expo-constants';

type HealthConnect = typeof import('react-native-health-connect');
let connection: Promise<HealthConnect | undefined> | undefined;

export async function androidHealth() {
  if (Constants.executionEnvironment === 'storeClient') return;
  return connection ??= import('react-native-health-connect').then(async health => {
    if (await health.initialize()) return health;
    connection = undefined;
  }).catch(error => {
    connection = undefined;
    throw error;
  });
}

export async function requestAndroidHealth(recordType: 'Steps' | 'SleepSession') {
  const health = await androidHealth();
  if (!health) return false;
  const result = await health.requestPermission([{ accessType: 'read', recordType }]);
  return result.some(permission => permission.accessType === 'read' && permission.recordType === recordType);
}
