import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import type {
  CycleState,
  NotificationPermissionState,
  SessionRecord,
  TimerDurations,
  TimerState,
} from '../types';
import {
  DEFAULT_DURATIONS,
  MAX_HISTORY_ENTRIES,
  advanceTimer,
  applyDurationsToIdleTimer,
  createInitialTimerState,
  getCompletionNotificationCopy,
  getCycleState,
  getProgress,
  getRemainingSeconds,
  pauseTimer,
  resetTimer,
  resumeTimer,
  sanitizeDurations,
  skipPhase,
  startTimer,
} from '../lib/timerEngine';
import {
  clearStoredHistory,
  loadAppData,
  saveDurations,
  saveHistory,
  saveNotificationPrompted,
  saveTimerState,
} from '../lib/storage';
import {
  cancelScheduledNotifications,
  configureNotificationHandler,
  ensureNotificationChannel,
  getNotificationPermissionState,
  openSystemNotificationSettings,
  reconcileForegroundCompletionNotification,
  requestNotificationPermission,
  scheduleUpcomingSessionNotifications,
} from '../lib/notifications';

const UI_TICK_MS = 250;

export interface UseFocusTimerResult {
  isHydrated: boolean;
  timerState: TimerState;
  durations: TimerDurations;
  history: SessionRecord[];
  cycleState: CycleState;
  remainingSeconds: number;
  progress: number;
  permissionState: NotificationPermissionState;
  lastCatchUpSummary: string | null;
  dismissCatchUpSummary: () => void;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  reset: () => Promise<void>;
  skip: () => Promise<void>;
  updateDurations: (next: TimerDurations) => Promise<void>;
  clearHistory: () => Promise<void>;
  requestNotifications: () => Promise<NotificationPermissionState>;
}

export function useFocusTimer(): UseFocusTimerResult {
  const [isHydrated, setIsHydrated] = useState(false);
  const [durations, setDurations] = useState<TimerDurations>(DEFAULT_DURATIONS);
  const [timerState, setTimerState] = useState<TimerState>(() =>
    createInitialTimerState(DEFAULT_DURATIONS)
  );
  const [history, setHistory] = useState<SessionRecord[]>([]);
  const [permissionState, setPermissionState] =
    useState<NotificationPermissionState>('undetermined');
  const [nowEpochMs, setNowEpochMs] = useState<number>(() => Date.now());
  const [lastCatchUpSummary, setLastCatchUpSummary] = useState<string | null>(null);

  const durationsRef = useRef<TimerDurations>(durations);
  const timerStateRef = useRef<TimerState>(timerState);
  const historyRef = useRef<SessionRecord[]>(history);
  const permissionRef = useRef<NotificationPermissionState>(permissionState);
  const hasPromptedRef = useRef(false);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');
  const isHydratedRef = useRef(false);
  const syncInFlightRef = useRef(false);

  durationsRef.current = durations;
  timerStateRef.current = timerState;
  historyRef.current = history;
  permissionRef.current = permissionState;

  const commitTimerState = useCallback(async (nextState: TimerState) => {
    timerStateRef.current = nextState;
    setTimerState(nextState);
    await saveTimerState(nextState);
  }, []);

  const appendCompletedSessions = useCallback(async (sessions: SessionRecord[]) => {
    if (sessions.length === 0) {
      return;
    }
    const merged = [...sessions, ...historyRef.current]
      .sort((a, b) => b.completedAtEpochMs - a.completedAtEpochMs)
      .slice(0, MAX_HISTORY_ENTRIES);
    historyRef.current = merged;
    setHistory(merged);
    await saveHistory(merged);
  }, []);

  const rescheduleNotificationsFor = useCallback(
    async (state: TimerState, currentDurations: TimerDurations, now: number) => {
      await cancelScheduledNotifications(state.scheduledNotificationIds);
      if (!state.isRunning || permissionRef.current !== 'granted') {
        if (state.scheduledNotificationIds.length > 0) {
          const cleared: TimerState = { ...state, scheduledNotificationIds: [] };
          await commitTimerState(cleared);
        }
        return state;
      }
      const ids = await scheduleUpcomingSessionNotifications(state, currentDurations, now);
      // Guard against stale async completion if timer state changed while scheduling.
      if (
        !timerStateRef.current.isRunning ||
        timerStateRef.current.endAtEpochMs !== state.endAtEpochMs
      ) {
        await cancelScheduledNotifications(ids);
        return timerStateRef.current;
      }
      const updated: TimerState = { ...timerStateRef.current, scheduledNotificationIds: ids };
      await commitTimerState(updated);
      return updated;
    },
    [commitTimerState]
  );

  const presentCompletionFeedback = useCallback(
    (
      completedSessions: SessionRecord[],
      totalCompletedCount: number,
      fromBackgroundOrLaunch: boolean
    ) => {
      if (completedSessions.length === 0) {
        return;
      }
      const latest = completedSessions[0];
      if (fromBackgroundOrLaunch) {
        if (totalCompletedCount === 1) {
          const label = latest.phase === 'work' ? 'Work session' : 'Break';
          setLastCatchUpSummary(
            `${label} completed while you were away. Saved to history and moved to the next phase.`
          );
        } else {
          setLastCatchUpSummary(
            `${totalCompletedCount} sessions completed while you were away. History and phase have been caught up.`
          );
        }
      }

      // When OS notification permission is not granted, always surface an in-app alert
      // so the user never misses a completed session.
      if (permissionRef.current !== 'granted') {
        if (totalCompletedCount === 1) {
          const copy = getCompletionNotificationCopy(latest.phase);
          Alert.alert(copy.title, copy.body);
        } else {
          Alert.alert(
            `${totalCompletedCount} sessions completed`,
            'Your timer advanced through the completed phases and recorded them in History.'
          );
        }
      }
    },
    []
  );

  const syncWithClock = useCallback(
    async (options?: { fromBackgroundOrLaunch?: boolean; forceReschedule?: boolean }) => {
      if (syncInFlightRef.current) {
        return;
      }
      const now = Date.now();
      setNowEpochMs(now);

      const currentState = timerStateRef.current;
      const currentDurations = durationsRef.current;

      if (!currentState.isRunning || currentState.endAtEpochMs === null) {
        return;
      }

      syncInFlightRef.current = true;
      try {
        const result = advanceTimer(currentState, currentDurations, now);
        if (result.totalCompletedCount > 0) {
          if (!options?.fromBackgroundOrLaunch && permissionRef.current === 'granted') {
            const latest = result.completedSessions[0];
            if (latest) {
              await reconcileForegroundCompletionNotification(
                latest.phase,
                latest.completedAtEpochMs
              );
            }
          }
          await appendCompletedSessions(result.completedSessions);
          await commitTimerState(result.state);
          presentCompletionFeedback(
            result.completedSessions,
            result.totalCompletedCount,
            Boolean(options?.fromBackgroundOrLaunch)
          );
          await rescheduleNotificationsFor(result.state, currentDurations, now);
        } else if (options?.forceReschedule && permissionRef.current === 'granted') {
          await rescheduleNotificationsFor(currentState, currentDurations, now);
        }
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [
      appendCompletedSessions,
      commitTimerState,
      presentCompletionFeedback,
      rescheduleNotificationsFor,
    ]
  );

  const ensurePermissionOnFirstUse = useCallback(async (): Promise<NotificationPermissionState> => {
    const currentStatus = await getNotificationPermissionState();
    permissionRef.current = currentStatus;
    setPermissionState(currentStatus);

    if (currentStatus === 'granted') {
      return 'granted';
    }
    if (hasPromptedRef.current) {
      return currentStatus;
    }

    hasPromptedRef.current = true;
    await saveNotificationPrompted(true);

    const { state } = await requestNotificationPermission();
    permissionRef.current = state;
    setPermissionState(state);

    if (state === 'denied') {
      Alert.alert(
        'Notifications turned off',
        'Focus Timer will still run and show in-app alerts when sessions end. You can enable notifications anytime in Settings.'
      );
    }
    return state;
  }, []);

  // Hydrate persisted state on launch and immediately catch up if time elapsed while closed.
  useEffect(() => {
    let active = true;
    configureNotificationHandler();

    const hydrate = async () => {
      await ensureNotificationChannel();
      const [data, perm] = await Promise.all([loadAppData(), getNotificationPermissionState()]);
      if (!active) {
        return;
      }

      hasPromptedRef.current = data.hasPromptedNotifications;
      permissionRef.current = perm;
      setPermissionState(perm);

      durationsRef.current = data.durations;
      setDurations(data.durations);

      historyRef.current = data.history;
      setHistory(data.history);

      const now = Date.now();
      setNowEpochMs(now);

      let initialState = applyDurationsToIdleTimer(data.timerState, data.durations);
      if (initialState.isRunning && initialState.endAtEpochMs !== null) {
        const result = advanceTimer(initialState, data.durations, now);
        if (result.totalCompletedCount > 0) {
          initialState = result.state;
          const merged = [...result.completedSessions, ...data.history]
            .sort((a, b) => b.completedAtEpochMs - a.completedAtEpochMs)
            .slice(0, MAX_HISTORY_ENTRIES);
          historyRef.current = merged;
          setHistory(merged);
          await saveHistory(merged);
          presentCompletionFeedback(result.completedSessions, result.totalCompletedCount, true);
        }

        timerStateRef.current = initialState;
        setTimerState(initialState);
        await saveTimerState(initialState);

        if (perm === 'granted') {
          await cancelScheduledNotifications(data.timerState.scheduledNotificationIds);
          const ids = await scheduleUpcomingSessionNotifications(initialState, data.durations, now);
          const withIds: TimerState = { ...initialState, scheduledNotificationIds: ids };
          if (active) {
            timerStateRef.current = withIds;
            setTimerState(withIds);
            await saveTimerState(withIds);
          }
        }
      } else {
        timerStateRef.current = initialState;
        setTimerState(initialState);
        if (initialState !== data.timerState) {
          await saveTimerState(initialState);
        }
      }

      isHydratedRef.current = true;
      setIsHydrated(true);
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [presentCompletionFeedback]);

  // Lightweight foreground refresh loop purely for visual countdown updates.
  // Source of truth is always Date.now() vs endAtEpochMs.
  useEffect(() => {
    if (!isHydrated || !timerState.isRunning || timerState.endAtEpochMs === null) {
      return;
    }
    const intervalId = setInterval(() => {
      void syncWithClock();
    }, UI_TICK_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [isHydrated, syncWithClock, timerState.endAtEpochMs, timerState.isRunning]);

  // Recompute immediately whenever the app returns to foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const wasBackgrounded = appStateRef.current !== 'active';
      appStateRef.current = nextAppState;

      if (nextAppState === 'active' && wasBackgrounded && isHydratedRef.current) {
        void (async () => {
          const perm = await getNotificationPermissionState();
          permissionRef.current = perm;
          setPermissionState(perm);
          await syncWithClock({ fromBackgroundOrLaunch: true, forceReschedule: false });
        })();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [syncWithClock]);

  const start = useCallback(async () => {
    setLastCatchUpSummary(null);
    await ensurePermissionOnFirstUse();
    const now = Date.now();
    setNowEpochMs(now);

    const prevIds = timerStateRef.current.scheduledNotificationIds;
    await cancelScheduledNotifications(prevIds);

    const started = startTimer(timerStateRef.current, durationsRef.current, now);
    await commitTimerState(started);
    await rescheduleNotificationsFor(started, durationsRef.current, now);
  }, [commitTimerState, ensurePermissionOnFirstUse, rescheduleNotificationsFor]);

  const pause = useCallback(async () => {
    const now = Date.now();
    setNowEpochMs(now);
    const prevIds = timerStateRef.current.scheduledNotificationIds;
    await cancelScheduledNotifications(prevIds);

    const { state: pausedState, advanced } = pauseTimer(
      timerStateRef.current,
      durationsRef.current,
      now
    );

    if (advanced.totalCompletedCount > 0) {
      await appendCompletedSessions(advanced.completedSessions);
      presentCompletionFeedback(advanced.completedSessions, advanced.totalCompletedCount, false);
    }

    await commitTimerState(pausedState);
    if (pausedState.isRunning) {
      await rescheduleNotificationsFor(pausedState, durationsRef.current, now);
    }
  }, [
    appendCompletedSessions,
    commitTimerState,
    presentCompletionFeedback,
    rescheduleNotificationsFor,
  ]);

  const resume = useCallback(async () => {
    setLastCatchUpSummary(null);
    const now = Date.now();
    setNowEpochMs(now);
    const prevIds = timerStateRef.current.scheduledNotificationIds;
    await cancelScheduledNotifications(prevIds);

    const resumed = resumeTimer(timerStateRef.current, now);
    await commitTimerState(resumed);
    await rescheduleNotificationsFor(resumed, durationsRef.current, now);
  }, [commitTimerState, rescheduleNotificationsFor]);

  const reset = useCallback(async () => {
    setLastCatchUpSummary(null);
    const now = Date.now();
    setNowEpochMs(now);
    const prevIds = timerStateRef.current.scheduledNotificationIds;
    await cancelScheduledNotifications(prevIds);

    const resetState = resetTimer(timerStateRef.current, durationsRef.current);
    await commitTimerState(resetState);
  }, [commitTimerState]);

  const skip = useCallback(async () => {
    setLastCatchUpSummary(null);
    const now = Date.now();
    setNowEpochMs(now);
    const prevIds = timerStateRef.current.scheduledNotificationIds;
    await cancelScheduledNotifications(prevIds);

    const skippedState = skipPhase(timerStateRef.current, durationsRef.current);
    await commitTimerState(skippedState);
  }, [commitTimerState]);

  const updateDurations = useCallback(
    async (next: TimerDurations) => {
      const safe = sanitizeDurations(next);
      durationsRef.current = safe;
      setDurations(safe);
      await saveDurations(safe);

      const currentState = timerStateRef.current;
      const updatedIdleState = applyDurationsToIdleTimer(currentState, safe);
      if (updatedIdleState !== currentState) {
        await commitTimerState(updatedIdleState);
      } else if (currentState.isRunning && permissionRef.current === 'granted') {
        // Refresh the second queued notification so the upcoming phase uses the updated duration.
        await rescheduleNotificationsFor(currentState, safe, Date.now());
      }
    },
    [commitTimerState, rescheduleNotificationsFor]
  );

  const clearHistory = useCallback(async () => {
    historyRef.current = [];
    setHistory([]);
    await clearStoredHistory();
  }, []);

  const requestNotifications = useCallback(async (): Promise<NotificationPermissionState> => {
    hasPromptedRef.current = true;
    await saveNotificationPrompted(true);
    const result = await requestNotificationPermission();
    permissionRef.current = result.state;
    setPermissionState(result.state);

    if (result.state === 'granted' && timerStateRef.current.isRunning) {
      await rescheduleNotificationsFor(timerStateRef.current, durationsRef.current, Date.now());
    } else if (result.state === 'denied' && !result.canAskAgain) {
      Alert.alert(
        'Enable notifications in Settings',
        'Notifications are blocked for this app. Open system settings to allow session completion alerts.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void openSystemNotificationSettings() },
        ]
      );
    }
    return result.state;
  }, [rescheduleNotificationsFor]);

  const dismissCatchUpSummary = useCallback(() => {
    setLastCatchUpSummary(null);
  }, []);

  const cycleState = useMemo(() => getCycleState(timerState), [timerState]);
  const remainingSeconds = useMemo(
    () => getRemainingSeconds(timerState, nowEpochMs),
    [nowEpochMs, timerState]
  );
  const progress = useMemo(
    () => getProgress(timerState, nowEpochMs),
    [nowEpochMs, timerState]
  );

  return {
    isHydrated,
    timerState,
    durations,
    history,
    cycleState,
    remainingSeconds,
    progress,
    permissionState,
    lastCatchUpSummary,
    dismissCatchUpSummary,
    start,
    pause,
    resume,
    reset,
    skip,
    updateDurations,
    clearHistory,
    requestNotifications,
  };
}
