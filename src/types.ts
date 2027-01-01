export type Phase = 'work' | 'break';

export type CycleState = 'idle' | 'running' | 'paused';

export type NotificationPermissionState = 'undetermined' | 'granted' | 'denied';

export interface TimerDurations {
  workMinutes: number;
  breakMinutes: number;
}

export interface TimerState {
  phase: Phase;
  durationSeconds: number;
  endAtEpochMs: number | null;
  remainingSecondsWhenPaused: number | null;
  isRunning: boolean;
  completedWorkCount: number;
  scheduledNotificationIds: string[];
}

export interface SessionRecord {
  id: string;
  phase: Phase;
  durationSeconds: number;
  completedAtEpochMs: number;
}

export interface AdvanceResult {
  state: TimerState;
  completedSessions: SessionRecord[];
  /**
   * Number of completed sessions that occurred, including any older ones
   * skipped from history retention if the app was backgrounded for a very long time.
   */
  totalCompletedCount: number;
}

export type RootTabParamList = {
  Timer: undefined;
  History: undefined;
  Settings: undefined;
};
