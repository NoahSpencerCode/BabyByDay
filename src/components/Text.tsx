import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native';

import { fonts, useTheme, type ThemeColors } from '@/theme';

export type TextVariant =
  | 'hero'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'smallStrong'
  | 'caption'
  | 'label'
  | 'number';

export type TextTone = 'default' | 'soft' | 'faint' | 'primary' | 'onPrimary' | 'accent' | 'danger' | 'success';

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  /** Overrides the tone. */
  color?: string;
  align?: 'left' | 'center' | 'right';
};

const toneColor = (tone: TextTone, colors: ThemeColors): string =>
  ({
    default: colors.ink,
    soft: colors.inkSoft,
    faint: colors.inkFaint,
    primary: colors.primaryDeep,
    onPrimary: colors.primaryInk,
    accent: colors.accent,
    danger: colors.danger,
    success: colors.success,
  })[tone];

/** Text in BabyByDay's two voices: hand-lettered headings and a rounded reading face. */
export function Text({ variant = 'body', tone = 'default', color, align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[styles[variant], { color: color ?? toneColor(tone, colors) }, align ? { textAlign: align } : null, style]}
    />
  );
}

const styles = StyleSheet.create({
  hero: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 46 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 30, lineHeight: 36 },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
  subheading: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 25 },
  small: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  smallStrong: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bodyHeavy, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
  number: { fontFamily: fonts.displayHeavy, fontSize: 34, lineHeight: 40 },
});
