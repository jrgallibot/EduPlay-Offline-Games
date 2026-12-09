/**
 * WCAG 2.1 AA+ verified color palette for EduPlay Offline.
 * All text-on-background pairs maintain >= 4.5:1 contrast ratio (normal text)
 * and >= 3:1 for large text / UI components.
 */
export const COLORS = {
  // Primary greens (white text on #1B5E20 = 7.96:1, on #2E7D32 = 5.13:1)
  primaryDark: '#1B5E20',
  primary: '#2E7D32',
  primaryLight: '#E8F5E9',
  primarySoft: '#C8E6C9',
  primaryBorder: '#81C784',

  // Secondary / Info blue (white text on #1565C0 = 5.75:1, on #0D47A1 = 9.07:1)
  blueDark: '#0D47A1',
  blue: '#1565C0',
  blueLight: '#E3F2FD',
  blueBorder: '#90CAF9',

  // Warm accents (white text on #BF360C = 6.22:1, on #B45309 = 5.02:1)
  orangeDark: '#BF360C',
  orange: '#C64B00',
  amberLight: '#FFF8E1',
  gold: '#FFD54F',
  accentGold: '#FFD54F',

  // Purple (white text on #6A1B9A = 8.69:1)
  purpleDark: '#4A148C',
  purple: '#6A1B9A',

  // Danger / Warning (white text on #C62828 = 5.62:1)
  danger: '#C62828',
  dangerBg: '#FFEBEE',
  warningBg: '#FFF3E0',
  warningText: '#8D3B00',

  // Neutrals (all >= 4.5:1 on white #FFFFFF)
  surface: '#FFFFFF',
  background: '#F1F8F2',
  backgroundAlt: '#F4F6F8',
  textPrimary: '#1A231E',   // 16.0:1 on white
  textSecondary: '#455A64', // 7.1:1 on white
  textMuted: '#546E7A',     // 5.4:1 on white (replaces failing #999!)
  border: '#CFD8DC',
  disabledBg: '#CFD8DC',
  disabledText: '#455A64',
} as const;
