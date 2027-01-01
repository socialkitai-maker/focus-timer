import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CycleState, Phase } from '../types';
import { colors, getPhaseColors } from '../theme';
import { formatTime, getPhaseLabel } from '../lib/timerEngine';

interface TimerDisplayProps {
  phase: Phase;
  cycleState: CycleState;
  remainingSeconds: number;
  durationSeconds: number;
  progress: number;
  completedWorkCount: number;
}

const RING_SIZE = 264;
const STROKE_WIDTH = 12;
const HALF_SIZE = RING_SIZE / 2;

const CYCLE_STATE_LABELS: Record<CycleState, string> = {
  idle: 'Ready',
  running: 'In progress',
  paused: 'Paused',
};

export function TimerDisplay({
  phase,
  cycleState,
  remainingSeconds,
  durationSeconds,
  progress,
  completedWorkCount,
}: TimerDisplayProps) {
  const phaseColors = getPhaseColors(phase);
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const rightDeg = -135 + Math.min(clampedProgress, 0.5) * 360;
  const leftDeg = -135 + Math.max(0, clampedProgress - 0.5) * 360;
  const totalMinutes = Math.max(1, Math.round(durationSeconds / 60));

  return (
    <View style={styles.container}>
      <View style={[styles.phasePill, { backgroundColor: phaseColors.tint }]}>
        <View style={[styles.phaseDot, { backgroundColor: phaseColors.accent }]} />
        <Text style={[styles.phaseText, { color: phaseColors.accent }]}>
          {getPhaseLabel(phase)} Session
        </Text>
      </View>

      <View
        style={styles.ringWrapper}
        accessible
        accessibilityRole="timer"
        accessibilityLabel={`${getPhaseLabel(phase)} session, ${formatTime(remainingSeconds)} remaining, ${CYCLE_STATE_LABELS[cycleState]}`}
      >
        <View style={[styles.trackRing, { borderColor: phaseColors.track }]} />

        <View style={styles.rightHalfClip}>
          <View
            style={[
              styles.halfCircle,
              styles.rightCircleOffset,
              {
                borderTopColor: phaseColors.accent,
                borderRightColor: phaseColors.accent,
                transform: [{ rotate: `${rightDeg}deg` }],
              },
            ]}
          />
        </View>

        <View style={styles.leftHalfClip}>
          <View
            style={[
              styles.halfCircle,
              styles.leftCircleOffset,
              {
                borderBottomColor: phaseColors.accent,
                borderLeftColor: phaseColors.accent,
                transform: [{ rotate: `${leftDeg}deg` }],
              },
            ]}
          />
        </View>

        <View style={styles.innerContent}>
          <Text style={styles.timeText}>{formatTime(remainingSeconds)}</Text>
          <View style={styles.stateRow}>
            <View
              style={[
                styles.stateIndicator,
                {
                  backgroundColor:
                    cycleState === 'running'
                      ? phaseColors.accent
                      : cycleState === 'paused'
                        ? colors.warning
                        : colors.textTertiary,
                },
              ]}
            />
            <Text style={styles.stateText}>{CYCLE_STATE_LABELS[cycleState]}</Text>
          </View>
          <Text style={styles.metaText}>{totalMinutes} min planned</Text>
        </View>
      </View>

      <View style={styles.cycleSummaryRow}>
        <Text style={styles.cycleSummaryLabel}>Completed focus sessions</Text>
        <View style={[styles.countBadge, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={styles.countBadgeText}>{completedWorkCount}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    marginBottom: 28,
    gap: 8,
  },
  phaseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  phaseText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  trackRing: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: HALF_SIZE,
    borderWidth: STROKE_WIDTH,
    backgroundColor: colors.surface,
  },
  rightHalfClip: {
    position: 'absolute',
    left: HALF_SIZE,
    top: 0,
    width: HALF_SIZE,
    height: RING_SIZE,
    overflow: 'hidden',
  },
  leftHalfClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: HALF_SIZE + 0.5,
    height: RING_SIZE,
    overflow: 'hidden',
  },
  halfCircle: {
    position: 'absolute',
    top: 0,
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: HALF_SIZE,
    borderWidth: STROKE_WIDTH,
    borderColor: 'transparent',
  },
  rightCircleOffset: {
    left: -HALF_SIZE,
  },
  leftCircleOffset: {
    left: 0,
  },
  innerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontSize: 60,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.5,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  stateIndicator: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  stateText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  metaText: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textTertiary,
  },
  cycleSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 26,
  },
  cycleSummaryLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  countBadge: {
    minWidth: 28,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
});
