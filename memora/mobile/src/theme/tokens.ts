/**
 * MEMORA design tokens: dark charcoal surfaces with a single warm orange accent,
 * matching the approved reference interface.
 */
export const colors = {
  background: '#0E0F13',
  surface: '#16181E',
  surfaceRaised: '#1E2129',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',
  text: '#F4F5F7',
  textMuted: '#9A9EA9',
  textFaint: '#60646F',
  accent: '#FF6B2C',
  accentStrong: '#FF8A4C',
  accentSoft: 'rgba(255,107,44,0.14)',
  accentGlow: 'rgba(255,107,44,0.35)',
  success: '#4ADE80',
  successSoft: 'rgba(74,222,128,0.12)',
  danger: '#FF5C5C',
  dangerSoft: 'rgba(255,92,92,0.12)',
  warning: '#FFB020',
  warningSoft: 'rgba(255,176,32,0.12)',
} as const;

export const radius = {
  sm: 12,
  md: 18,
  lg: 26,
  pill: 999,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const type = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700' as const, letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.8, textTransform: 'uppercase' as const },
} as const;
