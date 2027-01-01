import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import type { NotificationPermissionState, Phase, TimerDurations, TimerState } from '../types';
import { buildUpcomingBoundaries, getCompletionNotificationCopy } from './timerEngine';

export const NOTIFICATION_CHANNEL_ID = 'focus-timer-sessions';
const NOTIFICATION_SOURCE_TAG = 'focus-timer';

let handlerConfigured = false;
let channelConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') {
    return;
  }
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  handlerConfigured = true;
}

export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelConfigured) {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Session Alerts',
      description: 'Alerts when a focus or break session finishes.',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#E0523B',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
    channelConfigured = true;
  } catch {
    // Continue gracefully if channel creation fails on an unsupported runtime.
  }
}

function mapPermissionStatus(
  settings: Notifications.NotificationPermissionsStatus
): NotificationPermissionState {
  if (settings.granted || settings.status === 'granted') {
    return 'granted';
  }
  if (settings.status === 'denied') {
    return 'denied';
  }
  return 'undetermined';
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') {
    return 'denied';
  }
  try {
    const settings = await Notifications.getPermissionsAsync();
    return mapPermissionStatus(settings);
  } catch {
    return 'denied';
  }
}

export async function requestNotificationPermission(): Promise<{
  state: NotificationPermissionState;
  canAskAgain: boolean;
}> {
  if (Platform.OS === 'web') {
    return { state: 'denied', canAskAgain: false };
  }
  try {
    await ensureNotificationChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted || current.status === 'granted') {
      return { state: 'granted', canAskAgain: true };
    }
    if (!current.canAskAgain && current.status === 'denied') {
      return { state: 'denied', canAskAgain: false };
    }
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowSound: true,
        allowBadge: false,
      },
    });
    return {
      state: mapPermissionStatus(requested),
      canAskAgain: requested.canAskAgain,
    };
  } catch {
    return { state: 'denied', canAskAgain: false };
  }
}

export async function cancelScheduledNotifications(ids: string[]): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    if (ids.length > 0) {
      await Promise.all(
        ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined))
      );
    }
    // Also clean up any orphaned notifications created by this app.
    const allScheduled = await Notifications.getAllScheduledNotificationsAsync();
    const ours = allScheduled.filter(
      (item) => item.content.data?.source === NOTIFICATION_SOURCE_TAG
    );
    await Promise.all(
      ours.map((item) =>
        Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => undefined)
      )
    );
  } catch {
    // Non-fatal if cancellation fails.
  }
}

export async function scheduleUpcomingSessionNotifications(
  state: TimerState,
  durations: TimerDurations,
  nowEpochMs: number
): Promise<string[]> {
  if (Platform.OS === 'web' || !state.isRunning || state.endAtEpochMs === null) {
    return [];
  }
  try {
    await ensureNotificationChannel();
    const boundaries = buildUpcomingBoundaries(state, durations, 2);
    const ids: string[] = [];

    for (const boundary of boundaries) {
      if (boundary.endAtEpochMs <= nowEpochMs + 1000) {
        continue;
      }
      const copy = getCompletionNotificationCopy(boundary.phase);
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: copy.title,
          body: copy.body,
          sound: 'default',
          color: boundary.phase === 'work' ? '#1D9A6C' : '#E0523B',
          data: {
            source: NOTIFICATION_SOURCE_TAG,
            phase: boundary.phase,
            endAtEpochMs: boundary.endAtEpochMs,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: boundary.endAtEpochMs,
          ...(Platform.OS === 'android'
            ? { channelId: NOTIFICATION_CHANNEL_ID, delivery: 'bestEffort' as const }
            : {}),
        },
      });
      ids.push(id);
    }

    return ids;
  } catch {
    return [];
  }
}

export async function sendImmediateCompletionNotification(phase: Phase): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await ensureNotificationChannel();
    const copy = getCompletionNotificationCopy(phase);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: copy.title,
        body: copy.body,
        sound: 'default',
        data: {
          source: NOTIFICATION_SOURCE_TAG,
          phase,
        },
      },
      trigger: null,
    });
  } catch {
    // Non-fatal fallback; caller may still show an in-app alert when denied.
  }
}

export async function reconcileForegroundCompletionNotification(
  phase: Phase,
  completedEndAtEpochMs: number
): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    const allScheduled = await Notifications.getAllScheduledNotificationsAsync();
    const matching = allScheduled.filter(
      (item) =>
        item.content.data?.source === NOTIFICATION_SOURCE_TAG &&
        item.content.data?.endAtEpochMs === completedEndAtEpochMs
    );
    if (matching.length > 0) {
      await Promise.all(
        matching.map((item) =>
          Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => undefined)
        )
      );
      await sendImmediateCompletionNotification(phase);
    }
  } catch {
    // Non-fatal; timer state progression is unaffected.
  }
}

export async function openSystemNotificationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Ignore if device cannot open settings screen.
  }
}
