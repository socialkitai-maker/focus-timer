import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  parseDurationInput,
} from '../lib/timerEngine';

interface DurationStepperProps {
  label: string;
  description: string;
  value: number;
  accentColor: string;
  onChange: (nextMinutes: number) => void;
}

export function DurationStepper({
  label,
  description,
  value,
  accentColor,
  onChange,
}: DurationStepperProps) {
  const [textValue, setTextValue] = useState(String(value));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTextValue(String(value));
    setError(null);
  }, [value]);

  const handleTextChange = (raw: string) => {
    setTextValue(raw);
    const parsed = parseDurationInput(raw);
    if (parsed.valid && parsed.minutes !== null) {
      setError(null);
      onChange(parsed.minutes);
    } else {
      setError(parsed.error);
    }
  };

  const handleBlur = () => {
    const parsed = parseDurationInput(textValue);
    if (!parsed.valid || parsed.minutes === null) {
      // Restore the last valid saved duration so we never leave invalid input persisted.
      setTextValue(String(value));
      setError(null);
    }
  };

  const handleStep = (delta: number) => {
    const next = Math.max(MIN_DURATION_MINUTES, Math.min(MAX_DURATION_MINUTES, value + delta));
    setTextValue(String(next));
    setError(null);
    if (next !== value) {
      onChange(next);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.labelBlock}>
          <View style={styles.titleRow}>
            <View style={[styles.dot, { backgroundColor: accentColor }]} />
            <Text style={styles.label}>{label}</Text>
          </View>
          <Text style={styles.description}>{description}</Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${label}`}
            disabled={value <= MIN_DURATION_MINUTES}
            onPress={() => handleStep(-1)}
            style={({ pressed }) => [
              styles.stepButton,
              value <= MIN_DURATION_MINUTES && styles.stepButtonDisabled,
              pressed && value > MIN_DURATION_MINUTES && styles.stepButtonPressed,
            ]}
          >
            <Ionicons
              name="remove"
              size={20}
              color={value <= MIN_DURATION_MINUTES ? colors.textTertiary : colors.textPrimary}
            />
          </Pressable>

          <View style={styles.inputWrap}>
            <TextInput
              accessibilityLabel={`${label} in minutes`}
              style={[styles.input, error ? styles.inputError : null]}
              value={textValue}
              onChangeText={handleTextChange}
              onBlur={handleBlur}
              keyboardType="number-pad"
              returnKeyType="done"
              maxLength={3}
              selectTextOnFocus
            />
            <Text style={styles.unitText}>min</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Increase ${label}`}
            disabled={value >= MAX_DURATION_MINUTES}
            onPress={() => handleStep(1)}
            style={({ pressed }) => [
              styles.stepButton,
              value >= MAX_DURATION_MINUTES && styles.stepButtonDisabled,
              pressed && value < MAX_DURATION_MINUTES && styles.stepButtonPressed,
            ]}
          >
            <Ionicons
              name="add"
              size={20}
              color={value >= MAX_DURATION_MINUTES ? colors.textTertiary : colors.textPrimary}
            />
          </Pressable>
        </View>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  labelBlock: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  description: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    marginLeft: 16,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonPressed: {
    backgroundColor: '#E2E7EE',
  },
  stepButtonDisabled: {
    opacity: 0.45,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  input: {
    width: 54,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  inputError: {
    borderColor: colors.danger,
  },
  unitText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    color: colors.danger,
  },
});
