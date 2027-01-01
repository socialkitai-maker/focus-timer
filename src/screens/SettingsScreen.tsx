import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { CycleState, NotificationPermissionState, TimerDurations } from '../types';
import { colors } from '../theme';
import { DurationStepper } from '../components/DurationStepper';
import { DEFAULT_DURATIONS, MAX_DURATION_MINUTES, MIN_DURATION_MINUTES } from '../lib/timerEngine';

interface SettingsScreenProps {
  durations: TimerDurations;
  cycleState: CycleState;
  permissionState: NotificationPermissionState;
  onUpdateDurations: (next: TimerDurations) => void;
  onRequestNotifications: () => void;
}

const PRESETS: Array<{ label: string; workMinutes: number; breakMinutes: number }> = [
  { label: 'Classic (25 / 5)', workMinutes: 25, breakMinutes: 5 },
  { label: 'Deep (50 / 10)', workMinutes: 50, breakMinutes: 10 },
  { label: 'Short (15 / 3)', workMinutes: 15, breakMinutes: 3 },
  { label: 'Quick Test (1 / 1)', workMinutes: 1, breakMinutes: 1 },
];

export function SettingsScreen({
  durations,
  cycleState,
  permissionState,
  onUpdateDurations,
  onRequestNotifications,
}: SettingsScreenProps) {
  const isDefault =
    durations.workMinutes === DEFAULT_DURATIONS.workMinutes &&
    durations.breakMinutes === DEFAULT_DURATIONS.breakMinutes;

  const notificationMeta =
    permissionState === 'granted'
      ? {
          label: 'Enabled',
          description: 'You will get a local notification when each work or break session finishes.',
          color: colors.break.accent,
          tint: colors.break.tint,
          icon: 'notifications' as const,
          actionLabel: null,
        }
      : permissionState === 'denied'
        ? {
            label: 'Off (in-app alerts active)',
            description:
              'Notifications are disabled or unavailable on this platform. The timer still works and shows an in-app alert when a session finishes.',
            color: colors.warning,
            tint: colors.warningTint,
            icon: 'notifications-off' as const,
            actionLabel: Platform.OS === 'web' ? null : 'Enable in Settings',
          }
        : {
            label: 'Not requested yet',
            description:
              'Permission is requested automatically the first time you start a session, or enable it now.',
            color: colors.textSecondary,
            tint: colors.surfaceMuted,
            icon: 'notifications-outline' as const,
            actionLabel: 'Allow notifications',
          };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Settings</Text>
          </View>

          <Text style={styles.sectionTitle}>Session Durations</Text>
          <View style={styles.card}>
            <DurationStepper
              label="Work"
              description={`${MIN_DURATION_MINUTES}–${MAX_DURATION_MINUTES} minutes`}
              value={durations.workMinutes}
              accentColor={colors.work.accent}
              onChange={(workMinutes) =>
                onUpdateDurations({ ...durations, workMinutes })
              }
            />
            <View style={styles.divider} />
            <DurationStepper
              label="Break"
              description={`${MIN_DURATION_MINUTES}–${MAX_DURATION_MINUTES} minutes`}
              value={durations.breakMinutes}
              accentColor={colors.break.accent}
              onChange={(breakMinutes) =>
                onUpdateDurations({ ...durations, breakMinutes })
              }
            />

            {cycleState !== 'idle' ? (
              <View style={styles.activeHint}>
                <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.activeHintText}>
                  Your current session keeps its started length. Updated durations apply to the next
                  phase or after Reset.
                </Text>
              </View>
            ) : null}

            <View style={styles.presetsSection}>
              <Text style={styles.presetsLabel}>Quick presets</Text>
              <View style={styles.presetsRow}>
                {PRESETS.map((preset) => {
                  const selected =
                    durations.workMinutes === preset.workMinutes &&
                    durations.breakMinutes === preset.breakMinutes;
                  return (
                    <Pressable
                      key={preset.label}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() =>
                        onUpdateDurations({
                          workMinutes: preset.workMinutes,
                          breakMinutes: preset.breakMinutes,
                        })
                      }
                      style={[
                        styles.presetChip,
                        selected && styles.presetChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          selected && styles.presetChipTextSelected,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {!isDefault ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Restore default durations"
                onPress={() => onUpdateDurations({ ...DEFAULT_DURATIONS })}
                style={styles.resetDefaultsButton}
              >
                <Text style={styles.resetDefaultsText}>Reset to defaults (25 / 5 min)</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.sectionTitle}>Notifications</Text>
          <View style={styles.card}>
            <View style={styles.notifHeader}>
              <View style={[styles.notifIconWrap, { backgroundColor: notificationMeta.tint }]}>
                <Ionicons
                  name={notificationMeta.icon}
                  size={20}
                  color={notificationMeta.color}
                />
              </View>
              <View style={styles.notifBody}>
                <Text style={styles.notifStatus}>{notificationMeta.label}</Text>
                <Text style={styles.notifDescription}>{notificationMeta.description}</Text>
              </View>
            </View>

            {notificationMeta.actionLabel ? (
              <Pressable
                accessibilityRole="button"
                onPress={onRequestNotifications}
                style={({ pressed }) => [
                  styles.notifActionButton,
                  pressed && styles.notifActionButtonPressed,
                ]}
              >
                <Text style={styles.notifActionText}>{notificationMeta.actionLabel}</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.sectionTitle}>About Timing</Text>
          <View style={styles.card}>
            <Text style={styles.aboutText}>
              Focus Timer tracks sessions using persisted wall-clock end timestamps rather than a
              JavaScript countdown counter. If you switch apps, lock your screen, or close the app,
              returning automatically records every completed phase and resumes at the exact
              remaining time.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  header: {
    paddingHorizontal: 4,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 8,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 14,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  activeHint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    marginBottom: 4,
  },
  activeHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  presetsSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: 6,
  },
  presetsLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  presetChipSelected: {
    backgroundColor: colors.work.tint,
    borderColor: colors.work.accent,
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  presetChipTextSelected: {
    color: colors.work.accent,
  },
  resetDefaultsButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    marginTop: 4,
  },
  resetDefaultsText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.work.accent,
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 8,
  },
  notifIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: {
    flex: 1,
  },
  notifStatus: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  notifDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
    marginTop: 3,
  },
  notifActionButton: {
    marginTop: 6,
    marginBottom: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifActionButtonPressed: {
    backgroundColor: '#E2E7EE',
  },
  notifActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  aboutText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
    paddingVertical: 6,
  },
});
