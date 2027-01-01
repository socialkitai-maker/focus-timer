import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CycleState, Phase } from '../types';
import { colors, getPhaseColors } from '../theme';
import { getNextPhase, getPhaseLabel } from '../lib/timerEngine';

interface TimerControlsProps {
  phase: Phase;
  cycleState: CycleState;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSkip: () => void;
}

export function TimerControls({
  phase,
  cycleState,
  onStart,
  onPause,
  onResume,
  onReset,
  onSkip,
}: TimerControlsProps) {
  const phaseColors = getPhaseColors(phase);
  const nextLabel = getPhaseLabel(getNextPhase(phase));

  const primaryAction =
    cycleState === 'idle'
      ? { label: 'Start', icon: 'play' as const, onPress: onStart }
      : cycleState === 'running'
        ? { label: 'Pause', icon: 'pause' as const, onPress: onPause }
        : { label: 'Resume', icon: 'play' as const, onPress: onResume };

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={primaryAction.label}
        onPress={primaryAction.onPress}
        style={({ pressed }) => [
          styles.primaryButton,
          { backgroundColor: pressed ? phaseColors.accentPressed : phaseColors.accent },
        ]}
      >
        <Ionicons name={primaryAction.icon} size={22} color={colors.white} />
        <Text style={styles.primaryButtonText}>{primaryAction.label}</Text>
      </Pressable>

      <View style={styles.secondaryRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset session"
          disabled={cycleState === 'idle'}
          onPress={onReset}
          style={({ pressed }) => [
            styles.secondaryButton,
            cycleState === 'idle' && styles.disabledButton,
            pressed && cycleState !== 'idle' && styles.secondaryButtonPressed,
          ]}
        >
          <Ionicons
            name="refresh"
            size={18}
            color={cycleState === 'idle' ? colors.textTertiary : colors.textPrimary}
          />
          <Text
            style={[
              styles.secondaryButtonText,
              cycleState === 'idle' && styles.disabledButtonText,
            ]}
          >
            Reset
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Skip to ${nextLabel} session`}
          onPress={onSkip}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.secondaryButtonPressed,
          ]}
        >
          <Ionicons name="play-skip-forward" size={18} color={colors.textPrimary} />
          <Text style={styles.secondaryButtonText}>Skip to {nextLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 340,
    gap: 12,
  },
  primaryButton: {
    height: 58,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.2,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryButton: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryButtonPressed: {
    backgroundColor: '#E2E7EE',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  disabledButton: {
    opacity: 0.55,
  },
  disabledButtonText: {
    color: colors.textTertiary,
  },
});
