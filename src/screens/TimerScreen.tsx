import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { CycleState, NotificationPermissionState, Phase } from '../types';
import { colors } from '../theme';
import { TimerDisplay } from '../components/TimerDisplay';
import { TimerControls } from '../components/TimerControls';

interface TimerScreenProps {
  phase: Phase;
  cycleState: CycleState;
  remainingSeconds: number;
  durationSeconds: number;
  progress: number;
  completedWorkCount: number;
  permissionState: NotificationPermissionState;
  lastCatchUpSummary: string | null;
  onDismissCatchUpSummary: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSkip: () => void;
  onOpenSettings: () => void;
}

export function TimerScreen({
  phase,
  cycleState,
  remainingSeconds,
  durationSeconds,
  progress,
  completedWorkCount,
  permissionState,
  lastCatchUpSummary,
  onDismissCatchUpSummary,
  onStart,
  onPause,
  onResume,
  onReset,
  onSkip,
  onOpenSettings,
}: TimerScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Focus Timer</Text>
          {permissionState === 'denied' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications off, open Settings"
              onPress={onOpenSettings}
              style={styles.mutedBadge}
            >
              <Ionicons name="notifications-off-outline" size={14} color={colors.warning} />
              <Text style={styles.mutedBadgeText}>In-app alerts</Text>
            </Pressable>
          ) : null}
        </View>

        {lastCatchUpSummary ? (
          <View style={styles.catchUpBanner}>
            <Ionicons name="checkmark-circle" size={18} color={colors.break.accent} />
            <Text style={styles.catchUpText}>{lastCatchUpSummary}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss summary"
              hitSlop={8}
              onPress={onDismissCatchUpSummary}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.centerSection}>
          <TimerDisplay
            phase={phase}
            cycleState={cycleState}
            remainingSeconds={remainingSeconds}
            durationSeconds={durationSeconds}
            progress={progress}
            completedWorkCount={completedWorkCount}
          />
        </View>

        <View style={styles.controlsSection}>
          <TimerControls
            phase={phase}
            cycleState={cycleState}
            onStart={onStart}
            onPause={onPause}
            onResume={onResume}
            onReset={onReset}
            onSkip={onSkip}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  mutedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.warningTint,
  },
  mutedBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.warning,
  },
  catchUpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.break.tint,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 10,
  },
  catchUpText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  centerSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  controlsSection: {
    alignItems: 'center',
    paddingTop: 8,
  },
});
