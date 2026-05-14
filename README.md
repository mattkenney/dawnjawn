<p align="center">
  <img src="assets/icon.png" alt="Dawn Jawn icon" width="160" />
</p>

# Dawn Jawn

A sunrise-relative alarm clock for iOS and Android, built with Expo / React Native.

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
npm run ios       # or: npm run android
```

To produce a verification bundle without running a simulator:

```sh
npx expo export --platform ios --output-dir dist
```

## Project layout

- `App.js` — single-screen UI (toggle, offset stepper, location, next-alarm preview).
- `src/alarm.js` — settings persistence, location + reverse-geocode, sunrise math, notification scheduling.
- `src/backgroundTask.js` — `expo-background-task` definition + register/unregister helpers.
- `assets/icon.svg` — source for the app icon (brown bell + yellow sun); rasterized to PNG via `rsvg-convert`.

## TODO / known limitations

### iOS alarm limitation (important)

On iOS, Dawn Jawn delivers the wake-up as a **local notification**, not a true alarm-clock alarm.

- The notification will display and play its sound at the scheduled time, but iOS limits notification sounds to **about 30 seconds**.
- If the device is in **silent mode** or **Do Not Disturb / Focus**, the sound may be suppressed entirely — even though the alarm time is correct, you may not hear it.
- There is no public iOS API for a "ringing" alarm that overrides silent mode like the built-in Clock app does.

Possible mitigations (not yet implemented):

- [ ] Bundle a custom long-form alarm sound and accept the 30-second iOS cap explicitly.
- [ ] Add a Critical Alerts entitlement (requires Apple approval) so the alarm bypasses silent mode and Focus.
- [ ] Provide an Android foreground-service alarm path (full-screen intent + `USE_EXACT_ALARM`) for a more reliable wake-up on Android.
- [ ] Add an in-app fallback: if the user opens the app overnight, present a wake-up screen that plays a longer alarm sound from a foreground audio session.

### Other follow-ups

- [ ] Provide a way for users to override the auto-detected location (manual lat/lon or city search).
- [ ] Add tests for `nextAlarmTime` edge cases (polar latitudes where sunrise doesn't occur, DST transitions).
- [ ] Snooze / dismiss actions on the alarm notification.
- [ ] Persist and display the latest computed sunrise time (not just the alarm time) for context.
