import React, { useMemo } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { SessionRecord } from '../types';
import { colors, getPhaseColors } from '../theme';
import { formatDurationMinutes, getPhaseLabel } from '../lib/timerEngine';

interface HistoryScreenProps {
  history: SessionRecord[];
  onClearHistory: () => void;
}

function formatCompletedAt(epochMs: number): string {
  const date = new Date(epochMs);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function isSameCalendarDay(epochMs: number, reference: Date): boolean {
  const date = new Date(epochMs);
  return (
    date.getFullYear() === reference.getFullYear() &&
    date.getMonth() === reference.getMonth() &&
    date.getDate() === reference.getDate()
  );
}

export function HistoryScreen({ history, onClearHistory }: HistoryScreenProps) {
  const stats = useMemo(() => {
    const today = new Date();
    let workSessions = 0;
    let totalWorkSeconds = 0;
    let todaySessions = 0;

    for (const item of history) {
      if (item.phase === 'work') {
        workSessions += 1;
        totalWorkSeconds += item.durationSeconds;
      }
      if (isSameCalendarDay(item.completedAtEpochMs, today)) {
        todaySessions += 1;
      }
    }

    return {
      workSessions,
      totalWorkMinutes: Math.round(totalWorkSeconds / 60),
      todaySessions,
    };
  }, [history]);

  const handleConfirmClear = () => {
    Alert.alert(
      'Clear history?',
      'This will permanently remove all completed sessions from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear history', style: 'destructive', onPress: onClearHistory },
      ]
    );
  };

  const renderItem = ({ item }: { item: SessionRecord }) => {
    const phaseColors = getPhaseColors(item.phase);
    return (
      <View style={styles.row}>
        <View style={[styles.iconCircle, { backgroundColor: phaseColors.tint }]}>
          <Ionicons
            name={item.phase === 'work' ? 'flame' : 'cafe'}
            size={18}
            color={phaseColors.accent}
          />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>{getPhaseLabel(item.phase)} session</Text>
          <Text style={styles.rowSubtitle}>{formatCompletedAt(item.completedAtEpochMs)}</Text>
        </View>
        <View style={[styles.durationBadge, { backgroundColor: phaseColors.tint }]}>
          <Text style={[styles.durationBadgeText, { color: phaseColors.accent }]}>
            {formatDurationMinutes(item.durationSeconds)}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        {history.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear session history"
            onPress={handleConfirmClear}
            style={({ pressed }) => [styles.clearButton, pressed && styles.clearButtonPressed]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
            <Text style={styles.clearButtonText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.statsCard}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.workSessions}</Text>
          <Text style={styles.statLabel}>Focus done</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.totalWorkMinutes}m</Text>
          <Text style={styles.statLabel}>Focus time</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.todaySessions}</Text>
          <Text style={styles.statLabel}>Today</Text>
        </View>
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          history.length === 0 && styles.emptyListContent,
        ]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="time-outline" size={34} color={colors.textTertiary} />
            </View>
            <Text style={styles.emptyTitle}>No completed sessions yet</Text>
            <Text style={styles.emptyDescription}>
              Sessions appear here when they reach 00:00. Skipped or reset sessions are not
              recorded.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.dangerTint,
  },
  clearButtonPressed: {
    opacity: 0.75,
  },
  clearButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.danger,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rowSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  durationBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  durationBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  separator: {
    height: 10,
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingBottom: 48,
  },
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emptyDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
