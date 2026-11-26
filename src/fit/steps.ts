import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';

export const supportsDailySteps = Platform.OS === 'ios';
export const supportsSleep = supportsDailySteps && Constants.executionEnvironment !== 'storeClient';

export async function requestSteps() {
  return supportsDailySteps && await Pedometer.isAvailableAsync() && (await Pedometer.requestPermissionsAsync()).granted;
}

export async function readSteps(start: Date, end: Date) {
  if (!supportsDailySteps || !(await Pedometer.getPermissionsAsync()).granted) return;
  return (await Pedometer.getStepCountAsync(start, end)).steps;
}
