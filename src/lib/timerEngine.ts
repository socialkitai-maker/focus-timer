import type {
  AdvanceResult,
  CycleState,
  Phase,
  SessionRecord,
  TimerDurations,
  TimerState,
} from '../types';

export const DEFAULT_DURATIONS: TimerDurations = {
  workMinutes: 25,
  breakMinutes: 5,
};

export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 180;
export const MAX_HISTORY_ENTRIES = 200;
export const MAX_CATCHUP_RECORDS = 100;

export function getNextPhase(phase: Phase): Phase {
  return phase === 'work' ? 'break' : 'work';
}

export function getPhaseLabel(phase: Phase): string {
  return phase === 'work' ? 'Work' : 'Break';
}

export function getPhaseDurationSeconds(phase: Phase, durations: TimerDurations): number {
  const minutes = phase === 'work' ? durations.workMinutes : durations.breakMinutes;
  const safeMinutes = clampDurationMinutes(minutes, phase === 'work' ? DEFAULT_DURATIONS.workMinutes : DEFAULT_DURATIONS.breakMinutes);
  return safeMinutes * 60;
}

export function clampDurationMinutes(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.round(value);
  if (rounded < MIN_DURATION_MINUTES) {
    return MIN_DURATION_MINUTES;
  }
  if (rounded > MAX_DURATION_MINUTES) {
    return MAX_DURATION_MINUTES;
  }
  return rounded;
}

export function parseDurationInput(raw: string): {
  valid: boolean;
  minutes: number | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { valid: false, minutes: null, error: 'Enter a number of minutes.' };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      minutes: null,
      error: `Enter a whole number between ${MIN_DURATION_MINUTES} and ${MAX_DURATION_MINUTES}.`,
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < MIN_DURATION_MINUTES) {
    return {
      valid: false,
      minutes: null,
      error: `Duration must be at least ${MIN_DURATION_MINUTES} minute.`,
    };
  }
  if (parsed > MAX_DURATION_MINUTES) {
    return {
      valid: false,
      minutes: null,
      error: `Duration cannot exceed ${MAX_DURATION_MINUTES} minutes.`,
    };
  }
  return { valid: true, minutes: parsed, error: null };
}

export function sanitizeDurations(input: Partial<TimerDurations> | null | undefined): TimerDurations {
  return {
    workMinutes:
      typeof input?.workMinutes === 'number'
        ? clampDurationMinutes(input.workMinutes, DEFAULT_DURATIONS.workMinutes)
        : DEFAULT_DURATIONS.workMinutes,
    breakMinutes:
      typeof input?.breakMinutes === 'number'
        ? clampDurationMinutes(input.breakMinutes, DEFAULT_DURATIONS.breakMinutes)
        : DEFAULT_DURATIONS.breakMinutes,
  };
}

export function createInitialTimerState(durations: TimerDurations = DEFAULT_DURATIONS): TimerState {
  return {
    phase: 'work',
    durationSeconds: getPhaseDurationSeconds('work', durations),
    endAtEpochMs: null,
    remainingSecondsWhenPaused: null,
    isRunning: false,
    completedWorkCount: 0,
    scheduledNotificationIds: [],
  };
}

export function getCycleState(state: TimerState): CycleState {
  if (state.isRunning && state.endAtEpochMs !== null) {
    return 'running';
  }
  if (state.remainingSecondsWhenPaused !== null) {
    return 'paused';
  }
  return 'idle';
}

export function getRemainingSeconds(state: TimerState, nowEpochMs: number): number {
  if (state.isRunning && state.endAtEpochMs !== null) {
    return Math.max(0, Math.ceil((state.endAtEpochMs - nowEpochMs) / 1000));
  }
  if (state.remainingSecondsWhenPaused !== null) {
    return Math.max(0, Math.min(state.durationSeconds, state.remainingSecondsWhenPaused));
  }
  return Math.max(0, state.durationSeconds);
}

export function getProgress(state: TimerState, nowEpochMs: number): number {
  if (state.durationSeconds <= 0) {
    return 0;
  }
  const remainingMs =
    state.isRunning && state.endAtEpochMs !== null
      ? Math.max(0, state.endAtEpochMs - nowEpochMs)
      : getRemainingSeconds(state, nowEpochMs) * 1000;
  const totalMs = state.durationSeconds * 1000;
  const ratio = 1 - remainingMs / totalMs;
  return Math.max(0, Math.min(1, ratio));
}

export function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationMinutes(durationSeconds: number): string {
  const totalMinutes = Math.max(1, Math.round(durationSeconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function createSessionId(phase: Phase, completedAtEpochMs: number, sequence: number): string {
  return `${phase}-${completedAtEpochMs}-${sequence}`;
}

export function startTimer(
  state: TimerState,
  durations: TimerDurations,
  nowEpochMs: number
): TimerState {
  const durationSeconds = getPhaseDurationSeconds(state.phase, durations);
  return {
    ...state,
    durationSeconds,
    endAtEpochMs: nowEpochMs + durationSeconds * 1000,
    remainingSecondsWhenPaused: null,
    isRunning: true,
    scheduledNotificationIds: [],
  };
}

export function pauseTimer(
  state: TimerState,
  durations: TimerDurations,
  nowEpochMs: number
): { state: TimerState; advanced: AdvanceResult } {
  const advanced = advanceTimer(state, durations, nowEpochMs);
  const current = advanced.state;
  if (!current.isRunning || current.endAtEpochMs === null) {
    return { state: current, advanced };
  }
  const remaining = Math.max(0, Math.ceil((current.endAtEpochMs - nowEpochMs) / 1000));
  if (remaining === 0) {
    const settled = advanceTimer(current, durations, current.endAtEpochMs);
    return {
      state: {
        ...settled.state,
        isRunning: false,
        endAtEpochMs: null,
        remainingSecondsWhenPaused: null,
        scheduledNotificationIds: [],
      },
      advanced: {
        state: settled.state,
        completedSessions: [...settled.completedSessions, ...advanced.completedSessions],
        totalCompletedCount: advanced.totalCompletedCount + settled.totalCompletedCount,
      },
    };
  }
  return {
    state: {
      ...current,
      isRunning: false,
      endAtEpochMs: null,
      remainingSecondsWhenPaused: remaining,
      scheduledNotificationIds: [],
    },
    advanced,
  };
}

export function resumeTimer(state: TimerState, nowEpochMs: number): TimerState {
  const remaining =
    state.remainingSecondsWhenPaused !== null
      ? Math.max(1, state.remainingSecondsWhenPaused)
      : Math.max(1, state.durationSeconds);
  return {
    ...state,
    endAtEpochMs: nowEpochMs + remaining * 1000,
    remainingSecondsWhenPaused: null,
    isRunning: true,
    scheduledNotificationIds: [],
  };
}

export function resetTimer(state: TimerState, durations: TimerDurations): TimerState {
  return {
    ...state,
    durationSeconds: getPhaseDurationSeconds(state.phase, durations),
    endAtEpochMs: null,
    remainingSecondsWhenPaused: null,
    isRunning: false,
    scheduledNotificationIds: [],
  };
}

export function skipPhase(state: TimerState, durations: TimerDurations): TimerState {
  const next = getNextPhase(state.phase);
  return {
    ...state,
    phase: next,
    durationSeconds: getPhaseDurationSeconds(next, durations),
    endAtEpochMs: null,
    remainingSecondsWhenPaused: null,
    isRunning: false,
    scheduledNotificationIds: [],
  };
}

export function applyDurationsToIdleTimer(
  state: TimerState,
  durations: TimerDurations
): TimerState {
  if (getCycleState(state) !== 'idle') {
    return state;
  }
  const newDuration = getPhaseDurationSeconds(state.phase, durations);
  if (state.durationSeconds === newDuration) {
    return state;
  }
  return {
    ...state,
    durationSeconds: newDuration,
  };
}

/**
 * Advances a running timer across zero or more completed phase boundaries
 * using wall-clock timestamps. Never relies on a JS interval tick count.
 *
 * Returns completedSessions ordered most-recent-first for direct prepending
 * to the persisted history list.
 */
export function advanceTimer(
  state: TimerState,
  durations: TimerDurations,
  nowEpochMs: number
): AdvanceResult {
  if (!state.isRunning || state.endAtEpochMs === null || nowEpochMs < state.endAtEpochMs) {
    return {
      state,
      completedSessions: [],
      totalCompletedCount: 0,
    };
  }

  const safeDurations = sanitizeDurations(durations);
  const workMs = safeDurations.workMinutes * 60 * 1000;
  const breakMs = safeDurations.breakMinutes * 60 * 1000;
  const fullCycleMs = workMs + breakMs;

  let currentPhase = state.phase;
  let currentDurationSeconds = state.durationSeconds > 0
    ? state.durationSeconds
    : getPhaseDurationSeconds(currentPhase, safeDurations);
  let currentEndAt = state.endAtEpochMs;
  let completedWorkCount = state.completedWorkCount;
  let totalCompletedCount = 0;

  // Record the currently finishing session first.
  const chronologicalCompleted: SessionRecord[] = [];
  const pushRecord = (phase: Phase, durationSeconds: number, completedAtEpochMs: number) => {
    totalCompletedCount += 1;
    if (phase === 'work') {
      completedWorkCount += 1;
    }
    chronologicalCompleted.push({
      id: createSessionId(phase, completedAtEpochMs, totalCompletedCount),
      phase,
      durationSeconds,
      completedAtEpochMs,
    });
    if (chronologicalCompleted.length > MAX_CATCHUP_RECORDS) {
      chronologicalCompleted.shift();
    }
  };

  pushRecord(currentPhase, currentDurationSeconds, currentEndAt);
  currentPhase = getNextPhase(currentPhase);
  currentDurationSeconds = getPhaseDurationSeconds(currentPhase, safeDurations);
  currentEndAt += currentDurationSeconds * 1000;

  // If the app was left closed for an extreme period, fast-forward whole cycles
  // mathematically so we never loop millions of times, while still accurately
  // computing the tail sessions, phase, and endAtEpochMs.
  const remainingGapMs = nowEpochMs - currentEndAt;
  if (fullCycleMs > 0 && remainingGapMs > fullCycleMs * MAX_CATCHUP_RECORDS) {
    const cyclesToSkip = Math.floor(remainingGapMs / fullCycleMs) - Math.floor(MAX_CATCHUP_RECORDS / 2);
    if (cyclesToSkip > 0) {
      currentEndAt += cyclesToSkip * fullCycleMs;
      completedWorkCount += cyclesToSkip;
      totalCompletedCount += cyclesToSkip * 2;
      // Clear older records since the tail loop below will populate the latest sessions.
      chronologicalCompleted.length = 0;
    }
  }

  while (currentEndAt <= nowEpochMs) {
    pushRecord(currentPhase, currentDurationSeconds, currentEndAt);
    currentPhase = getNextPhase(currentPhase);
    currentDurationSeconds = getPhaseDurationSeconds(currentPhase, safeDurations);
    currentEndAt += currentDurationSeconds * 1000;
  }

  return {
    state: {
      phase: currentPhase,
      durationSeconds: currentDurationSeconds,
      endAtEpochMs: currentEndAt,
      remainingSecondsWhenPaused: null,
      isRunning: true,
      completedWorkCount,
      scheduledNotificationIds: [],
    },
    completedSessions: chronologicalCompleted.reverse(),
    totalCompletedCount,
  };
}

export function getCompletionNotificationCopy(phase: Phase): {
  title: string;
  body: string;
} {
  if (phase === 'work') {
    return {
      title: 'Work session complete — time for a break',
      body: 'Great focus. Step away for a short break.',
    };
  }
  return {
    title: 'Break complete — back to work',
    body: 'Ready for your next focus session?',
  };
}

export function buildUpcomingBoundaries(
  state: TimerState,
  durations: TimerDurations,
  count = 2
): Array<{ phase: Phase; endAtEpochMs: number }> {
  if (!state.isRunning || state.endAtEpochMs === null || count <= 0) {
    return [];
  }
  const safeDurations = sanitizeDurations(durations);
  const boundaries: Array<{ phase: Phase; endAtEpochMs: number }> = [];
  let phase = state.phase;
  let endAt = state.endAtEpochMs;

  for (let i = 0; i < count; i += 1) {
    boundaries.push({ phase, endAtEpochMs: endAt });
    phase = getNextPhase(phase);
    endAt += getPhaseDurationSeconds(phase, safeDurations) * 1000;
  }
  return boundaries;
}
