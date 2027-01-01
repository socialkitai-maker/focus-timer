# Focus Timer

A clean, offline-first Pomodoro Focus Timer built with React Native, Expo (managed workflow), and TypeScript. Designed for accurate background timing using persisted wall-clock timestamps, local completion notifications, and persistent session history.

## Features

- **Customizable Pomodoro cycles** — Defaults to **25 min work / 5 min break** with stepper controls, direct minute input (1–180 min), inline validation, quick presets, and local persistence.
- **Full timer controls** — Start, Pause, Resume, Reset, and Skip to next phase, with a clear phase indicator (Work/Break), `MM:SS` countdown ring, cycle status (`Ready`, `In progress`, `Paused`), and completed focus count.
- **Timestamp-based background timing** — Stores `phase`, `durationSeconds`, `endAtEpochMs`, and `isRunning` in AsyncStorage. On launch or app foreground, remaining time is recomputed from `Date.now()` vs `endAtEpochMs` (never from a JavaScript interval counter). Handles crossing one or multiple phase boundaries while backgrounded or closed.
- **Local completion notifications** — Uses `expo-notifications` to schedule session-end alerts (`Work session complete — time for a break` / `Break complete — back to work`). Requests permission on first start and degrades gracefully to in-app alerts if denied.
- **Persistent session history** — Records only completed sessions (sessions that reach `00:00`, never skipped or reset sessions) with phase type, duration, and completion timestamp, displayed most-recent-first with summary stats and a confirmed Clear action.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or newer; v20+ / v22+ / v24+ recommended)
- npm (bundled with Node.js) or yarn
- One of the following to run the app:
  - **Physical device** with the **Expo Go** app (iOS / Android)
  - **Android Studio** with an Android emulator
  - **Xcode** with an iOS simulator (macOS only)

## Install and Run

```bash
cd focus-timer
npm install
npx expo start
```

From the Expo CLI prompt:

- Press **`a`** to open in an Android emulator.
- Press **`i`** to open in an iOS simulator (macOS).
- Press **`w`** to open in a web browser (notifications fall back to in-app alerts on web).
- Or scan the QR code with **Expo Go** on your phone.

### Typecheck

```bash
npm run typecheck
```

## How to Test Each Feature

1. **Default cycle & controls**
   - Launch the app and confirm it starts on **Work Session** showing `25:00` and `Ready`.
   - Tap **Start**, wait a few seconds, then tap **Pause** and **Resume** — confirm time freezes and resumes cleanly.
   - Tap **Reset** — confirm time returns to the full planned duration without adding an entry to History.
   - Tap **Skip to Break** — confirm phase switches to **Break Session** (`05:00`) without adding an entry to History.

2. **Custom durations & validation**
   - Open **Settings**, adjust **Work** and **Break** using the `-`/`+` steppers or by typing into the minute box (e.g., try `0`, `abc`, or `999` to confirm inline validation and safe fallback).
   - Select **Quick Test (1 / 1)**, kill and reopen the app, and confirm `1` / `1` persists.
   - Confirm that changing durations while a session is active/paused keeps the current session's started length and applies the new duration on the next phase or after **Reset**.

3. **Notifications & denied permission**
   - Start a session for the first time — confirm the OS notification permission prompt appears.
   - **If granted:** set **Quick Test (1 / 1)**, start Work, background the app (or stay inside it), and verify the local notification arrives at `00:00`: `"Work session complete — time for a break"`.
   - **If denied:** deny permission in the prompt (or in system settings), run a `1 min` session, and verify the timer still finishes normally, displays the **"In-app alerts"** badge, and shows an in-app alert on completion.

4. **Background timing & multi-boundary catch-up**
   - Set **Quick Test (1 / 1)** in **Settings**.
   - Start a **Work** session and immediately send the app to the background (or force-close it).
   - **Mid-session:** return after ~20 seconds and confirm the countdown matches elapsed wall-clock time (`~00:40`).
   - **Single boundary:** return after ~75 seconds and confirm Work is recorded in **History**, the catch-up banner appears, and the timer is now running **Break** with `~00:45` remaining.
   - **Multiple boundaries:** return after ~2.5 minutes (e.g. 150+ seconds) and confirm both the **Work** (`1 min`) and **Break** (`1 min`) sessions were recorded in **History** with accurate completion timestamps, and the timer is running the next **Work** session at the exact remaining time.

5. **History & Clear confirmation**
   - Open **History** and verify entries are ordered most-recent-first with phase type, duration, and completion date/time.
   - Confirm skipped and reset sessions do **not** appear.
   - Tap **Clear**, verify the confirmation dialog appears, cancel once to confirm data remains, then confirm **Clear history** to wipe entries.

## Tech Stack

- [React Native](https://reactnative.dev/) (`0.88.2`)
- [Expo](https://expo.dev/) SDK 58 (managed workflow)
- [TypeScript](https://www.typescriptlang.org/) (strict mode)
- [React Navigation](https://reactnavigation.org/) (`@react-navigation/native`, `@react-navigation/bottom-tabs`)
- [`expo-notifications`](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [`@react-native-async-storage/async-storage`](https://react-native-async-storage.github.io/async-storage/)
- [`@expo/vector-icons`](https://docs.expo.dev/guides/icons/) (Ionicons)

## Project Structure

```text
focus-timer/
├── App.tsx                       # Root navigation (Timer / History / Settings tabs)
├── index.ts                      # Expo root registration
├── app.json                      # Expo config + expo-notifications plugin config
├── package.json                  # Dependencies and scripts
├── tsconfig.json                 # TypeScript strict configuration
├── .gitignore                    # Expo/Node/native ignore rules
├── assets/                       # App icons and splash assets
└── src/
    ├── types.ts                  # Shared TypeScript types
    ├── theme.ts                  # Color palette and phase theming helpers
    ├── lib/
    │   ├── timerEngine.ts        # Pure timestamp-based state machine & validation
    │   ├── storage.ts            # AsyncStorage load/save/clear helpers
    │   └── notifications.ts      # Notification channel, permissions, scheduling
    ├── hooks/
    │   └── useFocusTimer.ts      # Timer orchestration, AppState sync, alerts
    ├── components/
    │   ├── TimerDisplay.tsx      # Circular progress ring, phase badge, MM:SS
    │   ├── TimerControls.tsx     # Start / Pause / Resume / Reset / Skip buttons
    │   └── DurationStepper.tsx   # Steppers + validated numeric minute input
    └── screens/
        ├── TimerScreen.tsx       # Main timer view
        ├── HistoryScreen.tsx     # Stats + most-recent-first history list
        └── SettingsScreen.tsx    # Durations, presets, notification settings
```

## Notes & Assumptions

- **Continuous phase progression:** When a running session reaches `00:00` (in foreground or background), the timer records the completed session in history and immediately advances into the next phase using the exact boundary timestamp.
- **Notifications in Expo Go:** Local scheduled notifications work in Expo Go on both Android and iOS (remote push notifications are intentionally disabled via `"enableRemoteNotifications": false` in `app.json`). On physical Android devices, aggressive OEM battery optimization can occasionally delay scheduled `bestEffort` alarms by a few seconds.
- **History retention:** Keeps the most recent 200 completed sessions locally to keep storage lightweight. If a timer is left running for an extreme duration while the app is closed (e.g., weeks or months), whole cycles are fast-forwarded mathematically so launch remains instantaneous while preserving the exact phase, remaining time, and recent history entries.
- **Web support:** Running `npx expo start --web` works for quick UI inspection; OS notifications are disabled on web and automatically fall back to in-app alerts.
- **No backend / no accounts:** All state, settings, and history live exclusively on the device via AsyncStorage.
