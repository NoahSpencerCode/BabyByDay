/**
 * BabyByDay's look: a hand-drawn island. Warm sand paper and brown ink by day,
 * a moonlit lagoon with cream ink by night, and tropical accents in both.
 */

export const palette = {
  lagoon: '#1FA8A0',
  lagoonDeep: '#12807C',
  seaGlass: '#BFE8DF',
  sky: '#8FD3E8',
  coral: '#F07A5A',
  hibiscus: '#E5508A',
  mango: '#F6B73C',
  palm: '#4E9A47',
  sunset: '#F28C38',
  white: '#FFFFFF',
} as const;

export type ThemeColors = {
  /** The page: sand-colored paper (day) or the night lagoon. */
  paper: string;
  /** Slightly deeper paper for cards' drawn shadows and wells. */
  paperDeep: string;
  /** Raised surfaces such as cards. */
  card: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  primary: string;
  primaryInk: string;
  accent: string;
  danger: string;
  success: string;
};

export const lightColors: ThemeColors = {
  paper: '#FBF3E4',
  paperDeep: '#F1E2C6',
  card: '#FFFAF0',
  ink: '#3B2A20',
  inkSoft: '#6E5646',
  inkFaint: '#A08A76',
  primary: palette.lagoon,
  primaryInk: '#FFFFFF',
  accent: palette.coral,
  danger: '#C8442F',
  success: palette.palm,
};

export const darkColors: ThemeColors = {
  paper: '#0E2A33',
  paperDeep: '#0A1F26',
  card: '#133640',
  ink: '#F4E9D3',
  inkSoft: '#C9BBA3',
  inkFaint: '#8FA3A1',
  primary: '#3FD1C6',
  primaryInk: '#06232A',
  accent: '#FF9A7A',
  danger: '#FF8A73',
  success: '#7FCB73',
};

export const fonts = {
  /** Hand-lettered display face for titles and numbers. */
  display: 'ShantellSans_700Bold',
  displayHeavy: 'ShantellSans_800ExtraBold',
  /** Rounded, friendly text face. */
  body: 'Nunito_400Regular',
  bodyMedium: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
} as const;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radii = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const layout = {
  /** Width at which the app switches to the sidebar layout. */
  wideBreakpoint: 900,
  maxContentWidth: 760,
  tabBarHeight: 70,
  sidebarWidth: 248,
} as const;

/** Stroke widths for drawn ink lines. */
export const ink = { hairline: 1.25, line: 2, bold: 2.75 } as const;
