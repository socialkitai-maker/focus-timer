import type { Phase } from './types';

export const colors = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EFF2F6',
  border: '#E5E9F0',
  textPrimary: '#14181F',
  textSecondary: '#647084',
  textTertiary: '#93A0B4',
  work: {
    accent: '#E0523B',
    accentPressed: '#C7422D',
    tint: '#FDEEEB',
    track: '#F9DDD7',
  },
  break: {
    accent: '#1D9A6C',
    accentPressed: '#167F58',
    tint: '#E7F6F0',
    track: '#CDECE0',
  },
  danger: '#DC2626',
  dangerTint: '#FEECEC',
  warning: '#B45309',
  warningTint: '#FEF3C7',
  white: '#FFFFFF',
} as const;

export function getPhaseColors(phase: Phase) {
  return phase === 'work' ? colors.work : colors.break;
}
