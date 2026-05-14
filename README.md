<p align="center">
  <img src="assets/icon.png" alt="Dawn Jawn icon" width="160" />
</p>

# Dawn Jawn

A sunrise-relative alarm clock for Android and iOS, built with Expo / React Native.

Pick an offset from sunrise — negative to wake up before, positive to wake up after, or zero to wake up exactly at sunrise (the default). Dawn Jawn uses your approximate location to compute the local sunrise each day and schedules a local notification at the alarm time. Every evening at 8:00 PM, it surfaces a notification showing tomorrow's alarm time so you know what to expect.

## Features

- Sunrise-relative alarm — pick an offset from −120 to +120 minutes in 5-minute steps (negative = before sunrise, positive = after).
- One-tap on/off.
- Location-aware sunrise calculation via `suncalc` and `expo-location`.
- Evening preview notification at 8:00 PM showing tomorrow's wake time.
- Background task (`expo-background-task`) re-runs the scheduler periodically so the daily preview and next-day alarm stay current without opening the app.

## Running locally

Requires Node v24.

```sh
npm install
npm run android   # or: npm run ios — Android is the more complete target
```

Android gets a real alarm-clock UX (full-screen activity over the lock screen, foreground audio service, Snooze/Dismiss, boot rearm). iOS still delivers the wake-up as a plain local notification — see *Wake-up reliability* below.

To produce a verification bundle without running an emulator:

```sh
npx expo export --platform android --output-dir dist
```

## Project layout

- `App.js` — single-screen UI (toggle, offset stepper, location, next-alarm preview).
- `src/alarm.js` — settings persistence, location + reverse-geocode, sunrise math, scheduling (native Android alarm or `expo-notifications` on iOS).
- `src/backgroundTask.js` — `expo-background-task` definition + register/unregister helpers.
- `modules/dawn-jawn/` — local Expo module: Kotlin `AlarmManager.setAlarmClock()` scheduler + full-screen `AlarmActivity` for Android wake-up.
- `assets/icon.svg` — source for the app icon (brown bell + yellow sun); rasterized to PNG via `rsvg-convert`.

## Wake-up reliability

### Android

The Android morning alarm goes through a local Expo module (`modules/dawn-jawn/`) that schedules with **`AlarmManager.setAlarmClock()`** under `USE_EXACT_ALARM`. When it fires, an `AlarmReceiver` launches:

- a foreground `AlarmService` (type `mediaPlayback`) that plays the device's default alarm sound in a loop on `USAGE_ALARM` — audio survives the activity being killed,
- a full-screen `AlarmActivity` over the lock screen (`setShowWhenLocked` + `setTurnScreenOn`, `SCREEN_BRIGHT_WAKE_LOCK`) with **Snooze 10 min** and **Dismiss** buttons.

Snooze stops the service, schedules a fresh `setAlarmClock` for `now + 10 min` (with the same title/body), and closes the activity. Dismiss stops the service and closes the activity.

A `BootReceiver` listens for `BOOT_COMPLETED` / `LOCKED_BOOT_COMPLETED` and replays the most recent scheduled alarm from `SharedPreferences`, so reboots don't drop the alarm.

You can confirm the alarm is registered as exact via `adb shell dumpsys alarm | grep -A6 dawnjawn` — look for an `Alarm clock:` block and `exactAllowReason=policy_permission`.

### iOS

iOS delivers the wake-up as a **local notification**, not a true alarm-clock alarm.

- The notification will display and play its sound at the scheduled time, but iOS limits notification sounds to **about 30 seconds**.
- If the device is in **silent mode** or **Do Not Disturb / Focus**, the sound may be suppressed entirely — even though the alarm time is correct, you may not hear it.
- There is no public iOS API for a "ringing" alarm that overrides silent mode like the built-in Clock app does.

Possible mitigations (not yet implemented):

- [ ] Bundle a custom long-form alarm sound and accept the 30-second iOS cap explicitly.
- [ ] Add a Critical Alerts entitlement (requires Apple approval) so the alarm bypasses silent mode and Focus.
- [ ] Add an in-app fallback: if the user opens the app overnight, present a wake-up screen that plays a longer alarm sound from a foreground audio session.

### Other follow-ups

- [ ] Provide a way for users to override the auto-detected location (manual lat/lon or city search).
- [ ] Add tests for `nextAlarmTime` edge cases (polar latitudes where sunrise doesn't occur, DST transitions).
- [ ] Snooze / dismiss actions on the alarm notification.
- [ ] Persist and display the latest computed sunrise time (not just the alarm time) for context.
