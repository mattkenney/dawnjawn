import { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import {
  DEFAULT_SETTINGS,
  describeOffset,
  ensureNotificationSetup,
  formatClock,
  loadSettings,
  nextAlarmTime,
  requestLocation,
  rescheduleAll,
  saveSettings,
} from './src/alarm';
import {
  registerBackgroundReschedule,
  unregisterBackgroundReschedule,
} from './src/backgroundTask';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const OFFSET_MIN = -120;
const OFFSET_MAX = 120;
const OFFSET_STEP = 5;

export default function App() {
  return (
    <SafeAreaProvider>
      <DawnJawn />
    </SafeAreaProvider>
  );
}

function DawnJawn() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [nextAlarm, setNextAlarm] = useState(null);

  useEffect(() => {
    (async () => {
      const loaded = await loadSettings();
      setSettings(loaded);
      setLoading(false);
      if (loaded.enabled && loaded.latitude != null && loaded.longitude != null) {
        rescheduleAll(loaded).catch(() => {});
      }
    })();
  }, []);

  const recompute = useCallback((s) => {
    if (s.enabled && s.latitude != null && s.longitude != null) {
      setNextAlarm(nextAlarmTime(new Date(), s.latitude, s.longitude, s.offsetMinutes));
    } else {
      setNextAlarm(null);
    }
  }, []);

  useEffect(() => {
    recompute(settings);
  }, [settings, recompute]);

  const persistAndSchedule = async (next) => {
    setSettings(next);
    await saveSettings(next);
    try {
      await rescheduleAll(next);
      if (next.enabled && next.latitude != null && next.longitude != null) {
        await registerBackgroundReschedule();
      } else {
        await unregisterBackgroundReschedule();
      }
    } catch (e) {
      Alert.alert('Could not schedule alarm', String(e?.message ?? e));
    }
  };

  const toggleEnabled = async (value) => {
    setBusy(true);
    try {
      if (value) {
        const granted = await ensureNotificationSetup();
        if (!granted) {
          Alert.alert('Notifications disabled', 'Enable notifications in Settings to use the alarm.');
          setBusy(false);
          return;
        }
        let next = { ...settings, enabled: true };
        if (next.latitude == null || next.longitude == null) {
          const loc = await requestLocation();
          next = { ...next, ...loc };
        }
        await persistAndSchedule(next);
      } else {
        await persistAndSchedule({ ...settings, enabled: false });
      }
    } catch (e) {
      Alert.alert('Something went wrong', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const adjustOffset = (delta) => {
    const offsetMinutes = Math.min(
      OFFSET_MAX,
      Math.max(OFFSET_MIN, settings.offsetMinutes + delta),
    );
    if (offsetMinutes === settings.offsetMinutes) return;
    persistAndSchedule({ ...settings, offsetMinutes });
  };

  const refreshLocation = async () => {
    setBusy(true);
    try {
      const loc = await requestLocation();
      await persistAndSchedule({ ...settings, ...loc });
    } catch (e) {
      Alert.alert('Could not get location', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator color="#5C3414" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>Dawn Jawn</Text>
        <Text style={styles.subtitle}>Wake with the sun.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Alarm</Text>
          <Switch
            value={settings.enabled}
            onValueChange={toggleEnabled}
            disabled={busy}
            trackColor={{ false: '#D7C6A6', true: '#A0612B' }}
            thumbColor={settings.enabled ? '#FFE08A' : '#F4ECDB'}
          />
        </View>

        <View style={styles.divider} />

        <Text style={styles.rowLabel}>Sunrise offset</Text>
        <View style={styles.stepper}>
          <Pressable
            style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
            onPress={() => adjustOffset(-OFFSET_STEP)}
            disabled={busy || settings.offsetMinutes <= OFFSET_MIN}
          >
            <Text style={styles.stepBtnText}>−</Text>
          </Pressable>
          <Text style={styles.offsetValue}>
            {settings.offsetMinutes > 0 ? `+${settings.offsetMinutes}` : settings.offsetMinutes}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
            onPress={() => adjustOffset(OFFSET_STEP)}
            disabled={busy || settings.offsetMinutes >= OFFSET_MAX}
          >
            <Text style={styles.stepBtnText}>+</Text>
          </Pressable>
        </View>
        <Text style={styles.offsetDescription}>{describeOffset(settings.offsetMinutes)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.rowLabel}>Location</Text>
        <Text style={styles.locationText}>
          {settings.locationLabel
            ?? (settings.latitude != null
              ? `${settings.latitude.toFixed(2)}°, ${settings.longitude.toFixed(2)}°`
              : 'Not set')}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
          onPress={refreshLocation}
          disabled={busy}
        >
          <Text style={styles.secondaryBtnText}>
            {settings.latitude == null ? 'Use my location' : 'Update location'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.preview}>
        <Text style={styles.previewLabel}>Next alarm</Text>
        <Text style={styles.previewTime}>
          {nextAlarm ? formatClock(nextAlarm) : '—'}
        </Text>
        {nextAlarm ? (
          <Text style={styles.previewDate}>
            {nextAlarm.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
          </Text>
        ) : (
          <Text style={styles.previewDate}>
            {settings.enabled ? 'Set your location to schedule.' : 'Turn the alarm on to schedule.'}
          </Text>
        )}
      </View>

      <Text style={styles.footnote}>
        Each evening at 8:00 PM, Dawn Jawn shows you tomorrow’s alarm time.
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: '#FFF3C4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: {
    flex: 1,
    backgroundColor: '#FFF3C4',
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  header: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    color: '#5C3414',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#8A6A3A',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFBEC',
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#5C3414',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    fontSize: 16,
    color: '#5C3414',
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#F2E5C2',
    marginVertical: 14,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 28,
  },
  stepBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#A0612B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPressed: {
    backgroundColor: '#7A4A1F',
  },
  stepBtnText: {
    color: '#FFF3C4',
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 30,
  },
  offsetValue: {
    fontSize: 44,
    fontWeight: '700',
    color: '#5C3414',
    minWidth: 100,
    textAlign: 'center',
  },
  offsetDescription: {
    marginTop: 8,
    textAlign: 'center',
    color: '#8A6A3A',
    fontSize: 14,
  },
  locationText: {
    fontSize: 15,
    color: '#8A6A3A',
    marginTop: 6,
    marginBottom: 12,
  },
  secondaryBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F2E5C2',
  },
  secondaryBtnPressed: {
    backgroundColor: '#E5D29A',
  },
  secondaryBtnText: {
    color: '#5C3414',
    fontWeight: '600',
  },
  preview: {
    backgroundColor: '#A0612B',
    borderRadius: 18,
    padding: 22,
    marginTop: 6,
    alignItems: 'center',
  },
  previewLabel: {
    color: '#FFE08A',
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  previewTime: {
    color: '#FFFBEC',
    fontSize: 48,
    fontWeight: '700',
    marginTop: 6,
  },
  previewDate: {
    color: '#FFE08A',
    fontSize: 14,
    marginTop: 4,
  },
  footnote: {
    color: '#8A6A3A',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 16,
  },
});
