import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { enterPop, glide, radii, spacing, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { Icon, type IconName } from './Icon';
import { usePressSink } from './motion/usePressSink';
import { Text } from './Text';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Radio buttons in a group (default), a checkbox, or a plain button. */
  role?: 'radio' | 'checkbox' | 'button';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A small drawn pill for picking one or more options. */
export function Chip({ label, selected = false, onPress, icon, role = 'radio', disabled = false, style }: ChipProps) {
  const { colors } = useTheme();
  const sink = usePressSink();
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        haptics.select();
        onPress?.();
      }}
      onPressIn={disabled ? undefined : sink.onPressIn}
      onPressOut={disabled ? undefined : sink.onPressOut}
      accessibilityRole={role}
      accessibilityState={{ selected, checked: role === 'button' ? undefined : selected, disabled }}
      accessibilityLabel={label}
      style={[styles.host, disabled && styles.disabled, style]}>
      <DrawnBox
        seed={`chip-${label}`}
        fill={selected ? colors.primary : colors.card}
        strokeWidth={selected ? 2.4 : 1.8}
        radius={radii.pill}
        shadow
        shadowOffset={{ x: 2, y: 3 }}
        press={sink.press}
        style={styles.box}>
        <Animated.View layout={glide} style={styles.row}>
          {selected && role !== 'button' ? (
            <Animated.View entering={enterPop()}>
              <Icon name="check" size={16} color={colors.primaryInk} />
            </Animated.View>
          ) : null}
          {icon ? <Icon name={icon} size={18} color={selected ? colors.primaryInk : colors.ink} wash={!selected} /> : null}
          <Text variant="smallStrong" color={selected ? colors.primaryInk : colors.ink} numberOfLines={1}>
            {label}
          </Text>
        </Animated.View>
      </DrawnBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  host: { alignSelf: 'flex-start' },
  disabled: { opacity: 0.5 },
  box: { minHeight: 40, paddingHorizontal: spacing.lg, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
