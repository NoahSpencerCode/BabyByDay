import { Platform, useColorScheme, useWindowDimensions } from 'react-native';

import { darkColors, layout, lightColors, type ThemeColors } from './tokens';

export * from './tokens';

/** The current colors; follows the device's light or dark setting. */
export function useTheme(): { colors: ThemeColors; scheme: 'light' | 'dark' } {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { colors: scheme === 'dark' ? darkColors : lightColors, scheme };
}

/** Screens are see-through on web so the drawn island background shows. */
export function useScreenBackground(): string {
  const { colors } = useTheme();
  return Platform.OS === 'web' ? 'transparent' : colors.paper;
}

/** Tablets and desktops get a sidebar instead of the floating tab bar. */
export function useIsWide(): boolean {
  return useWindowDimensions().width >= layout.wideBreakpoint;
}

export * from './motion';
