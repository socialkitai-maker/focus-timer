import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Phase, SessionRecord, TimerDurations, TimerState } from '../types';
import {
  DEFAULT_DURATIONS,
  MAX_HISTORY_ENTRIES,
  createInitialTimerState,
  sanitizeDurations,
} from './timerEngine';

const KEYS = {
  DURATIONS: '@focus_timer/durations_v1',
  TIMER_STATE: '@focus_timer/timer_state_v1',
  HISTORY: '@focus_timer/history_v1',
  NOTIFICATION_PROMPTED: '@focus_timer/notification_prompted_v1',
} as const;

export interface PersistedAppData {
  durations: TimerDurations;
  timerState: TimerState;
  history: SessionRecord[];
  hasPromptedNotifications: boolean;
}

function isPhase(value: unknown): value is Phase {
  return value === 'work' || value === 'break';
}

function parseTimerState(raw: string | null, durations: TimerDurations): TimerState {
  if (!raw) {
    return createInitialTimerState(durations);
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return createInitialTimerState(durations);
    }
    const candidate = parsed as Record<string, unknown>;
    const phase: Phase = isPhase(candidate.phase) ? candidate.phase : 'work';
    const durationSeconds =
      typeof candidate.durationSeconds === 'number' &&
      Number.isFinite(candidate.durationSeconds) &&
      candidate.durationSeconds >= 60
        ? Math.round(candidate.durationSeconds)
        : (phase === 'work' ? durations.workMinutes : durations.breakMinutes) * 60;
    const endAtEpochMs =
      typeof candidate.endAtEpochMs === 'number' && Number.isFinite(candidate.endAtEpochMs)
        ? candidate.endAtEpochMs
        : null;
    const remainingSecondsWhenPaused =
      typeof candidate.remainingSecondsWhenPaused === 'number' &&
      Number.isFinite(candidate.remainingSecondsWhenPaused) &&
      candidate.remainingSecondsWhenPaused >= 0
        ? Math.round(candidate.remainingSecondsWhenPaused)
        : null;
    const isRunning = Boolean(candidate.isRunning) && endAtEpochMs !== null;
    const completedWorkCount =
      typeof candidate.completedWorkCount === 'number' &&
      Number.isFinite(candidate.completedWorkCount) &&
      candidate.completedWorkCount >= 0
        ? Math.floor(candidate.completedWorkCount)
        : 0;
    const scheduledNotificationIds = Array.isArray(candidate.scheduledNotificationIds)
      ? candidate.scheduledNotificationIds.filter((item): item is string => typeof item === 'string')
      : [];

    return {
      phase,
      durationSeconds,
      endAtEpochMs: isRunning ? endAtEpochMs : null,
      remainingSecondsWhenPaused: isRunning ? null : remainingSecondsWhenPaused,
      isRunning,
      completedWorkCount,
      scheduledNotificationIds,
    };
  } catch {
    return createInitialTimerState(durations);
  }
}

function parseDurations(raw: string | null): TimerDurations {
  if (!raw) {
    return { ...DEFAULT_DURATIONS };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_DURATIONS };
    }
    return sanitizeDurations(parsed as Partial<TimerDurations>);
  } catch {
    return { ...DEFAULT_DURATIONS };
  }
}

function parseHistory(raw: string | null): SessionRecord[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is SessionRecord => {
        if (!item || typeof item !== 'object') {
          return false;
        }
        const entry = item as Record<string, unknown>;
        return (
          typeof entry.id === 'string' &&
          isPhase(entry.phase) &&
          typeof entry.durationSeconds === 'number' &&
          Number.isFinite(entry.durationSeconds) &&
          entry.durationSeconds > 0 &&
          typeof entry.completedAtEpochMs === 'number' &&
          Number.isFinite(entry.completedAtEpochMs)
        );
      })
      .sort((a, b) => b.completedAtEpochMs - a.completedAtEpochMs)
      .slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export async function loadAppData(): Promise<PersistedAppData> {
  try {
    const entries = await AsyncStorage.multiGet([
      KEYS.DURATIONS,
      KEYS.TIMER_STATE,
      KEYS.HISTORY,
      KEYS.NOTIFICATION_PROMPTED,
    ]);
    const map = new Map(entries);
    const durations = parseDurations(map.get(KEYS.DURATIONS) ?? null);
    const timerState = parseTimerState(map.get(KEYS.TIMER_STATE) ?? null, durations);
    const history = parseHistory(map.get(KEYS.HISTORY) ?? null);
    const hasPromptedNotifications = map.get(KEYS.NOTIFICATION_PROMPTED) === 'true';

    return {
      durations,
      timerState,
      history,
      hasPromptedNotifications,
    };
  } catch {
    return {
      durations: { ...DEFAULT_DURATIONS },
      timerState: createInitialTimerState(DEFAULT_DURATIONS),
      history: [],
      hasPromptedNotifications: false,
    };
  }
}

export async function saveDurations(durations: TimerDurations): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.DURATIONS, JSON.stringify(sanitizeDurations(durations)));
  } catch {
    // Storage failures should not break active timer behavior.
  }
}

export async function saveTimerState(state: TimerState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.TIMER_STATE, JSON.stringify(state));
  } catch {
    // Storage failures should not break active timer behavior.
  }
}

export async function saveHistory(history: SessionRecord[]): Promise<void> {
  try {
    const trimmed = history.slice(0, MAX_HISTORY_ENTRIES);
    await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(trimmed));
  } catch {
    // Storage failures should not break active timer behavior.
  }
}

export async function clearStoredHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.HISTORY);
  } catch {
    // Ignore storage removal failure cleanly.
  }
}

export async function saveNotificationPrompted(prompted: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.NOTIFICATION_PROMPTED, prompted ? 'true' : 'false');
  } catch {
    // Ignore storage failure cleanly.
  }
}
