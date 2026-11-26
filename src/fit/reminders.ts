import * as Notifications from 'expo-notifications';
import type { Language, Profile, ReminderCategory, ReminderFrequency } from './model';
import { scheduled } from './training';
import i18n from './i18n';

export const supportsReminders = true;
const defaultAndroidImportance = 5;
let configured = false;

export function configureReminders() {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

const contentKeys: Record<ReminderCategory, { title: string; body: string }> = {
  workout: { title: 'reminderWorkoutTitle', body: 'reminderWorkoutBody' },
  meal: { title: 'reminderMealTitle', body: 'reminderMealBody' },
  water: { title: 'reminderWaterTitle', body: 'reminderWaterBody' },
  goal: { title: 'reminderGoalTitle', body: 'reminderGoalBody' },
  weekly: { title: 'reminderWeeklyTitle', body: 'reminderWeeklyBody' },
  measurement: { title: 'reminderMeasurementTitle', body: 'reminderMeasurementBody' },
  achievement: { title: 'reminderAchievementTitle', body: 'reminderAchievementBody' },
};

function localizedContent(category: ReminderCategory, language: Language) {
  const { title, body } = contentKeys[category];
  return { title: i18n.t(title, { lng: language }), body: i18n.t(body, { lng: language }), data: { fitvisionReminder: true, category } };
}

let pending = Promise.resolve(false);
let restNotification = Promise.resolve();
const restNotificationId = 'fitvision-workout-rest';

export function syncWorkoutRest(deadline?: number) {
  restNotification = restNotification.catch(() => undefined).then(async () => {
    await Notifications.cancelScheduledNotificationAsync(restNotificationId);
    if (!deadline || deadline <= Date.now() || !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync(restNotificationId, { name: i18n.t('restNotification'), importance: defaultAndroidImportance });
    const seconds = Math.ceil((deadline - Date.now()) / 1000);
    if (seconds < 1) return;
    await Notifications.scheduleNotificationAsync({
      identifier: restNotificationId,
      content: { title: i18n.t('restNotification') },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: restNotificationId },
    });
  });
  return restNotification;
}

export function syncReminders(prefs: Partial<Record<ReminderCategory, boolean>>, language: Language, profile: Profile, requestPermission = true, frequency: ReminderFrequency = {}) {
  const task = pending.catch(() => false).then(() => replaceReminders(prefs, language, profile, requestPermission, frequency));
  pending = task;
  return task;
}

async function replaceReminders(prefs: Partial<Record<ReminderCategory, boolean>>, language: Language, profile: Profile, requestPermission: boolean, frequency: ReminderFrequency) {
  const enabled = (Object.keys(contentKeys) as ReminderCategory[]).filter(category => prefs[category]);
  if (enabled.length) await Notifications.setNotificationChannelAsync('fitvision-reminders', {
    name: i18n.t('reminderChannel', { lng: language }),
    importance: defaultAndroidImportance,
  });
  if (enabled.length) {
    const current = await Notifications.getPermissionsAsync();
    const permission = current.granted || !requestPermission ? current : await Notifications.requestPermissionsAsync();
    if (!permission.granted) return false;
  }
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(existing.filter(item => item.content.data?.fitvisionReminder === true)
    .map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  if (!enabled.length) return true;
  const scheduleWeekly = async (category: ReminderCategory, weekday: number, hour: number) => {
    await Notifications.scheduleNotificationAsync({
      content: localizedContent(category, language),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute: 0, channelId: 'fitvision-reminders' },
    });
  };
  const scheduleDaily = async (category: ReminderCategory, hour: number) => {
    await Notifications.scheduleNotificationAsync({
      content: localizedContent(category, language),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'fitvision-reminders' },
    });
  };
  for (const category of enabled) {
    if (category === 'workout') {
      for (let offset = 0; offset < 7; offset++) {
        const date = new Date(); date.setDate(date.getDate() + offset);
        if (scheduled(date, profile)) await scheduleWeekly(category, date.getDay() + 1, 17);
      }
    } else if (category === 'meal' || category === 'water' || category === 'goal') {
      const hour = { meal: 19, water: 15, goal: 20 }[category];
      if (frequency[category] === 'threeTimesWeekly') {
        for (const weekday of [2, 4, 6]) await scheduleWeekly(category, weekday, hour);
      } else await scheduleDaily(category, hour);
    } else if (category === 'weekly') await scheduleWeekly(category, 1, 18);
    else if (category === 'measurement') await scheduleWeekly(category, 7, 9);
  }
  return true;
}

export async function notifyAchievement(language: Language) {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    content: localizedContent('achievement', language),
    trigger: null,
  });
}
