import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs, useTheme } from '@/theme';

/** Progress through a few steps: done dots fill in, the current one stretches into a pill. */
export function StepDots({ count, current }: { count: number; current: number }) {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current + 1} of ${count}`}
      accessibilityValue={{ min: 1, max: count, now: current + 1 }}>
      {Array.from({ length: count }, (_, i) => (
        <Dot key={i} state={i < current ? 'done' : i === current ? 'current' : 'todo'} />
      ))}
    </View>
  );
}

function Dot({ state }: { state: 'done' | 'current' | 'todo' }) {
  const { colors } = useTheme();
  const grow = useSharedValue(state === 'current' ? 1 : 0);
  const fill = useSharedValue(state === 'todo' ? 0 : 1);

  useEffect(() => {
    grow.set(withSpring(state === 'current' ? 1 : 0, springs.bouncy));
    fill.set(withSpring(state === 'todo' ? 0 : 1, springs.snappy));
  }, [fill, grow, state]);

  const style = useAnimatedStyle(() => ({ width: 12 + grow.get() * 22 }));
  const inner = useAnimatedStyle(() => ({ opacity: fill.get(), transform: [{ scale: 0.4 + fill.get() * 0.6 }] }));

  return (
    <Animated.View style={[styles.dot, { borderColor: colors.ink }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.inner, { backgroundColor: colors.primary }, inner]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { height: 12, borderRadius: 6, borderWidth: 2, overflow: 'hidden' },
  inner: { borderRadius: 6 },
});
