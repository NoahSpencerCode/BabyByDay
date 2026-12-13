/**
 * BabyByDay's look: a hand-drawn island in full sun. Bright cream paper, warm
 * brown ink and vivid tropical color by day; a glowing lagoon with cream ink
 * by night.
 */

export const palette = {
  lagoon: '#25CFC0',
  lagoonDeep: '#0B8A83',
  seaGlass: '#B9F3E8',
  sky: '#8FE0FA',
  coral: '#FF7A59',
  hibiscus: '#FF5C9B',
  mango: '#FFC533',
  palm: '#4FBB47',
  sunset: '#FF9838',
  sand: '#FFE3A0',
  white: '#FFFFFF',
} as const;

/** Soft, bright tints for cards, notices and chosen options. */
export type Washes = { sea: string; sand: string; mango: string; coral: string; leaf: string; sky: string };

export type ThemeColors = {
  /** The page: sunlit cream paper (day) or the night lagoon. */
  paper: string;
  /** The color of drawn drop shadows under cards and buttons. */
  paperDeep: string;
  /** Raised surfaces such as cards. */
  card: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  /** Bright turquoise for buttons and chosen things; text on it uses primaryInk. */
  primary: string;
  primaryInk: string;
  /** A deeper turquoise for marks and lines that sit on paper or cards. */
  primaryDeep: string;
  accent: string;
  danger: string;
  success: string;
  wash: Washes;
};

export const lightColors: ThemeColors = {
  paper: '#FFF9EA',
  paperDeep: '#FFDF9E',
  card: '#FFFEFA',
  ink: '#3B2A20',
  inkSoft: '#6B5242',
  inkFaint: '#A38B74',
  primary: palette.lagoon,
  primaryInk: '#3B2A20',
  primaryDeep: palette.lagoonDeep,
  accent: palette.coral,
  danger: '#C8442F',
  success: '#2F9A3B',
  wash: { sea: '#C6F6EE', sand: '#FFEDC2', mango: '#FFE590', coral: '#FFD9CC', leaf: '#D9F7C8', sky: '#D2F1FD' },
};

export const darkColors: ThemeColors = {
  paper: '#0F3240',
  paperDeep: '#092029',
  card: '#174656',
  ink: '#FFF4DD',
  inkSoft: '#D8CBB2',
  inkFaint: '#9FB6B3',
  primary: '#4FE5D8',
  primaryInk: '#06232A',
  primaryDeep: '#8AF0E6',
  accent: '#FFA98C',
  danger: '#FF9580',
  success: '#8FDD82',
  wash: { sea: '#1C6573', sand: '#51462A', mango: '#66501C', coral: '#6E382E', leaf: '#27643A', sky: '#1F5A78' },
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
