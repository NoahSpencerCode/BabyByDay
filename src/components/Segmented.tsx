import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { radii, spacing, springs, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Option<T extends string> = { value: T; label: string; icon?: IconName };

type SegmentedProps<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
};

/**
 * A drawn switch between a few choices. The colored pill under the chosen one
 * slides across with a spring when the choice changes.
 */
export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const slide = useSharedValue(index);
  const inner = width - PAD * 2;
  const segment = inner / options.length;

  useEffect(() => {
    slide.set(withSpring(index, springs.bouncy));
  }, [index, slide]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() * segment }] }));
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <DrawnBox seed={`segmented-${accessibilityLabel}`} fill={colors.card} radius={radii.pill} shadow shadowOffset={{ x: 2, y: 3 }} style={styles.box} onLayout={onLayout}>
      <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
        {width ? (
          <Animated.View style={[styles.pill, { width: segment }, pillStyle]} pointerEvents="none">
            <DrawnBox seed={`segmented-pill-${accessibilityLabel}`} fill={colors.primary} radius={radii.pill} strokeWidth={1.8} style={StyleSheet.absoluteFill} />
          </Animated.View>
        ) : null}
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                if (selected) return;
                haptics.select();
                onChange(option.value);
              }}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, checked: selected }}
              style={styles.segment}>
              {option.icon ? <Icon name={option.icon} size={20} color={selected ? colors.primaryInk : colors.ink} wash={!selected} /> : null}
              <Text variant="smallStrong" color={selected ? colors.primaryInk : colors.inkSoft}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </DrawnBox>
  );
}

const PAD = 4;

const styles = StyleSheet.create({
  box: { alignSelf: 'center', padding: PAD, minWidth: 220 },
  row: { flexDirection: 'row' },
  pill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  segment: { flex: 1, minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
});
