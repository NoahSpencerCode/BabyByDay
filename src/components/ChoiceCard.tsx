import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { enterItem, enterPop, glide, palette, radii, spacing, springs, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { Icon, type IconName } from './Icon';
import { usePressSink } from './motion/usePressSink';
import { Text } from './Text';

type ChoiceCardProps = {
  title: string;
  description?: string;
  icon: IconName;
  selected?: boolean;
  onPress: () => void;
  /** Shown under the card when selected, e.g. follow-up options. */
  children?: ReactNode;
};

/** A big drawn option card with an icon, for one-tap answers. Choosing it gives a little hop. */
export function ChoiceCard({ title, description, icon, selected = false, onPress, children }: ChoiceCardProps) {
  const { colors, scheme } = useTheme();
  const sink = usePressSink();
  const hop = useSharedValue(1);
  const selectedFill = scheme === 'dark' ? '#17505A' : palette.seaGlass;

  useEffect(() => {
    if (selected) hop.set(withSequence(withTiming(1.035, { duration: 110 }), withSpring(1, springs.bouncy)));
  }, [hop, selected]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: hop.get() }, { rotate: `${(hop.get() - 1) * -120}deg` }],
  }));
  const hopStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (hop.get() - 1) * 0.5 }] }));

  return (
    <Animated.View layout={glide}>
      <Animated.View style={hopStyle}>
        <Pressable
          onPress={() => {
            haptics.select();
            onPress();
          }}
          onPressIn={sink.onPressIn}
          onPressOut={sink.onPressOut}
          accessibilityRole="radio"
          accessibilityState={{ selected, checked: selected }}
          accessibilityLabel={description ? `${title}. ${description}` : title}>
          <DrawnBox
            seed={`choice-${title}`}
            fill={selected ? selectedFill : colors.card}
            strokeWidth={selected ? 2.75 : 2}
            radius={radii.lg}
            shadow
            press={sink.press}
            style={styles.box}>
            <View style={styles.row}>
              <Animated.View style={[styles.icon, iconStyle]}>
                <Icon name={icon} size={34} />
              </Animated.View>
              <View style={styles.text}>
                <Text variant="subheading">{title}</Text>
                {description ? (
                  <Text variant="small" tone="soft">
                    {description}
                  </Text>
                ) : null}
              </View>
              {selected ? (
                <Animated.View entering={enterPop()}>
                  <Icon name="check" size={26} color={colors.primary} />
                </Animated.View>
              ) : null}
            </View>
          </DrawnBox>
        </Pressable>
      </Animated.View>
      {selected && children ? (
        <Animated.View entering={enterItem(0, 60)} style={styles.extra}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { paddingVertical: spacing.lg, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 40, alignItems: 'center' },
  text: { flex: 1, gap: 2 },
  extra: { paddingTop: spacing.md, paddingLeft: spacing.xl },
});
