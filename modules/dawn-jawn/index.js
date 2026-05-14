import { requireOptionalNativeModule } from 'expo-modules-core';

const DawnJawnAlarm = requireOptionalNativeModule('DawnJawnAlarm');

export const isAvailable = !!DawnJawnAlarm;

export function scheduleAlarm(date, title, body) {
  if (!DawnJawnAlarm) return false;
  DawnJawnAlarm.scheduleAlarm(date.getTime(), title, body);
  return true;
}

export function cancelAlarm() {
  if (!DawnJawnAlarm) return;
  DawnJawnAlarm.cancelAlarm();
}

export function canScheduleExactAlarms() {
  if (!DawnJawnAlarm) return false;
  return DawnJawnAlarm.canScheduleExactAlarms();
}
