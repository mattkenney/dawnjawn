import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SunCalc from 'suncalc';
import * as DawnJawnAlarm from '../modules/dawn-jawn';

export const STORAGE_KEY = 'dawnjawn.settings.v1';
export const ALARM_ID = 'dawnjawn-sunrise-alarm';
export const PREVIEW_ID = 'dawnjawn-evening-preview';
export const CHANNEL_ID = 'dawnjawn-alarms';

export const DEFAULT_SETTINGS = {
  enabled: false,
  offsetMinutes: 0,
  latitude: null,
  longitude: null,
  locationLabel: null,
};

export function describeOffset(offsetMinutes) {
  if (offsetMinutes === 0) return 'at sunrise';
  const abs = Math.abs(offsetMinutes);
  return offsetMinutes < 0 ? `${abs} min before sunrise` : `${abs} min after sunrise`;
}

export async function loadSettings() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export async function ensureNotificationSetup() {
  const perm = await Notifications.getPermissionsAsync();
  let granted = perm.granted || perm.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  if (!granted) {
    const req = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
    granted = req.granted;
  }
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Dawn Jawn Alarms',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 400, 250, 400],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true,
  });
  return granted;
}

export async function requestLocation() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission denied');
  }
  const pos = await Location.getLastKnownPositionAsync({
    maxAge: 1000 * 60 * 60 * 6,
  }) ?? await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  let label = null;
  try {
    const places = await Location.reverseGeocodeAsync({
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    });
    if (places && places[0]) {
      const p = places[0];
      label = [p.city || p.subregion, p.region].filter(Boolean).join(', ');
    }
  } catch {
    // best-effort label
  }
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    locationLabel: label,
  };
}

export function sunriseFor(date, lat, lon) {
  const times = SunCalc.getTimes(date, lat, lon);
  return times.sunrise;
}

export function nextAlarmTime(now, lat, lon, offsetMinutes) {
  const offsetMs = offsetMinutes * 60 * 1000;
  const todaySunrise = sunriseFor(now, lat, lon);
  const todayAlarm = new Date(todaySunrise.getTime() + offsetMs);
  if (todayAlarm.getTime() > now.getTime()) {
    return todayAlarm;
  }
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowSunrise = sunriseFor(tomorrow, lat, lon);
  return new Date(tomorrowSunrise.getTime() + offsetMs);
}

function nextEveningPreview(now) {
  const target = new Date(now);
  target.setHours(20, 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

export function formatClock(date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const useNativeAlarm = Platform.OS === 'android' && DawnJawnAlarm.isAvailable;

export async function cancelAll() {
  await Notifications.cancelScheduledNotificationAsync(ALARM_ID).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(PREVIEW_ID).catch(() => {});
  if (useNativeAlarm) DawnJawnAlarm.cancelAlarm();
}

export async function rescheduleAll(settings) {
  await cancelAll();
  if (!settings.enabled || settings.latitude == null || settings.longitude == null) {
    return { alarmAt: null, previewAt: null };
  }
  const now = new Date();
  const alarmAt = nextAlarmTime(now, settings.latitude, settings.longitude, settings.offsetMinutes);
  const previewAt = nextEveningPreview(now);

  const alarmTitle = 'Dawn Jawn — rise and shine';
  const alarmBody = `It's ${describeOffset(settings.offsetMinutes)}.`;

  if (useNativeAlarm) {
    DawnJawnAlarm.scheduleAlarm(alarmAt, alarmTitle, alarmBody);
  } else {
    await Notifications.scheduleNotificationAsync({
      identifier: ALARM_ID,
      content: {
        title: alarmTitle,
        body: alarmBody,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: alarmAt,
        channelId: CHANNEL_ID,
      },
    });
  }

  const previewAlarm = nextAlarmTime(previewAt, settings.latitude, settings.longitude, settings.offsetMinutes);
  await Notifications.scheduleNotificationAsync({
    identifier: PREVIEW_ID,
    content: {
      title: 'Tomorrow’s Dawn Jawn',
      body: `Alarm set for ${formatClock(previewAlarm)} (${describeOffset(settings.offsetMinutes)}).`,
      sound: null,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: previewAt,
      channelId: CHANNEL_ID,
    },
  });

  return { alarmAt, previewAt };
}
