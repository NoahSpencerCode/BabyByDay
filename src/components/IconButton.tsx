import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/lib/haptics';
import { radii, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { Icon, type IconName } from './Icon';
import { usePressSink } from './motion/usePressSink';

type IconButtonProps = {
  icon: IconName;
  accessibilityLabel: string;
  onPress?: () => void;
  size?: number;
  disabled?: boolean;
  fill?: string;
  style?: StyleProp<ViewStyle>;
};

/** A round drawn button holding one icon (back, profile, next month…). */
export function IconButton({ icon, accessibilityLabel, onPress, size = 44, disabled = false, fill, style }: IconButtonProps) {
  const { colors } = useTheme();
  const sink = usePressSink();
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        haptics.tap();
        onPress?.();
      }}
      onPressIn={disabled ? undefined : sink.onPressIn}
      onPressOut={disabled ? undefined : sink.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={[disabled && styles.disabled, style]}>
      <DrawnBox
        seed={`iconbutton-${icon}`}
        fill={fill ?? colors.card}
        radius={radii.pill}
        shadow
        press={sink.press}
        style={[styles.box, { width: size, height: size }]}>
        <Icon name={icon} size={size * 0.52} wash={false} />
      </DrawnBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
});
