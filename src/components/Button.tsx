import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { enterFade, palette, radii, spacing, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { usePressSink } from './motion/usePressSink';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
export type ButtonSize = 'lg' | 'md' | 'sm';

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** An icon drawn before the title. */
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const HEIGHT: Record<ButtonSize, number> = { lg: 58, md: 48, sm: 38 };

/** A drawn button that sinks onto its pencil shadow when pressed and springs back. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const sink = usePressSink();
  const inactive = disabled || loading;

  const fill = {
    primary: colors.primary,
    secondary: colors.card,
    accent: palette.mango,
    ghost: undefined,
    danger: colors.danger,
  }[variant];
  const textColor = {
    primary: colors.primaryInk,
    secondary: colors.ink,
    accent: '#3B2A20',
    ghost: colors.ink,
    danger: '#FFFFFF',
  }[variant];
  const drawn = variant !== 'ghost';

  return (
    <Pressable
      onPress={() => {
        if (inactive) return;
        haptics.tap();
        onPress?.();
      }}
      onPressIn={inactive || !drawn ? undefined : sink.onPressIn}
      onPressOut={inactive || !drawn ? undefined : sink.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[fullWidth ? styles.full : styles.auto, style]}>
      <DrawnBox
        seed={`button-${variant}-${title}`}
        fill={fill}
        stroke={drawn ? undefined : 'transparent'}
        radius={size === 'sm' ? radii.md : radii.lg}
        shadow={drawn}
        press={sink.press}
        style={[
          styles.box,
          { minHeight: HEIGHT[size], paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl, opacity: disabled ? 0.45 : 1 },
        ]}>
        <View style={styles.row}>
          {loading ? (
            <Animated.View entering={enterFade(0, 200)}>
              <ActivityIndicator size="small" color={textColor} />
            </Animated.View>
          ) : (
            icon
          )}
          <Text
            variant={size === 'sm' ? 'smallStrong' : 'subheading'}
            color={textColor}
            style={drawn ? null : styles.ghostText}
            numberOfLines={1}>
            {title}
          </Text>
        </View>
      </DrawnBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  full: { alignSelf: 'stretch' },
  auto: { alignSelf: 'flex-start' },
  box: { justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ghostText: { textDecorationLine: 'underline' },
});
