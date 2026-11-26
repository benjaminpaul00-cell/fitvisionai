import type { Language, Profile, ReminderCategory, ReminderFrequency } from './model';

export const supportsReminders = false;
export function configureReminders() {}
export async function syncWorkoutRest(_deadline?: number) {}
export async function notifyAchievement(_language: Language) {}
export async function syncReminders(_prefs: Partial<Record<ReminderCategory, boolean>>, _language: Language, _profile: Profile, _requestPermission = true, _frequency: ReminderFrequency = {}) {
  return false;
}
