import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/lib/haptics';
import { palette, radii, spacing, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { usePressSink } from './motion/usePressSink';

export type CardTone = 'card' | 'sea' | 'sand' | 'mango' | 'coral' | 'paper';

type CardProps = {
  children: ReactNode;
  /** A stable name for the outline's wobble. */
  seed: string;
  tone?: CardTone;
  /** Tilts the card a little, like a note pinned to a board (degrees). */
  tilt?: number;
  padding?: number;
  shadow?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** A hand-drawn card. Pressable when given onPress: it sinks onto its shadow. */
export function Card({
  children,
  seed,
  tone = 'card',
  tilt = 0,
  padding = spacing.lg,
  shadow = true,
  onPress,
  accessibilityLabel,
  style,
}: CardProps) {
  const { colors, scheme } = useTheme();
  const sink = usePressSink();
  const dark = scheme === 'dark';
  const fill = {
    card: colors.card,
    paper: colors.paper,
    sea: dark ? '#17505A' : palette.seaGlass,
    sand: dark ? '#3A3324' : '#F6E3BC',
    mango: dark ? '#4A3A1A' : '#FCE3A6',
    coral: dark ? '#4A2A26' : '#FBD3C4',
  }[tone];

  const box = (
    <DrawnBox
      seed={`card-${seed}`}
      fill={fill}
      radius={radii.lg}
      shadow={shadow}
      rotate={tilt}
      press={onPress ? sink.press : undefined}
      style={[{ padding, gap: spacing.md }, onPress ? null : style]}>
      {children}
    </DrawnBox>
  );

  if (!onPress) return box;
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      onPressIn={sink.onPressIn}
      onPressOut={sink.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.pressable, style]}>
      {box}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: { alignSelf: 'stretch' },
});
