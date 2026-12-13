import { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { haptics } from '@/lib/haptics';
import { radii, useTheme } from '@/theme';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Days to mark on the track (milestones), and today. */
  marks: number[];
  today: number | null;
  label: string;
};

const THUMB = 28;

/**
 * A drawn slider for the day: drag anywhere on the track, or use a screen reader's adjust actions
 * (one day at a time). Milestones show as small ticks, and today as a taller one.
 */
export function DaySlider({ value, min, max, onChange, marks, today, label }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const span = Math.max(1, max - min);
  const x = (day: number) => ((day - min) / span) * Math.max(0, width - THUMB) + THUMB / 2;
  const pick = (event: GestureResponderEvent) => {
    const at = event.nativeEvent.locationX - THUMB / 2;
    const day = Math.round(min + (at / Math.max(1, width - THUMB)) * span);
    const next = Math.min(max, Math.max(min, day));
    if (next !== value) {
      haptics.select();
      onChange(next);
    }
  };

  return (
    <View
      style={styles.track}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={pick}
      onResponderMove={pick}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: `Day ${value}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => onChange(Math.min(max, Math.max(min, value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
      <View pointerEvents="none" style={[styles.rail, { backgroundColor: colors.wash.sea, borderColor: colors.ink }]} />
      <View pointerEvents="none" style={[styles.fill, { width: width ? x(value) : 0, backgroundColor: colors.primary, borderColor: colors.ink }]} />
      {width
        ? marks.map((m) => <View key={m} pointerEvents="none" style={[styles.tick, { left: x(m) - 1, backgroundColor: colors.ink }]} />)
        : null}
      {width && today !== null ? <View pointerEvents="none" style={[styles.today, { left: x(today) - 2, backgroundColor: colors.accent }]} /> : null}
      {width ? (
        <View pointerEvents="none" style={[styles.thumb, { left: x(value) - THUMB / 2, backgroundColor: colors.card, borderColor: colors.ink }]}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 44, justifyContent: 'center' },
  rail: { position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: 10, borderRadius: radii.pill, borderWidth: 1.5 },
  fill: { position: 'absolute', left: THUMB / 2 - 1, height: 10, borderRadius: radii.pill, borderWidth: 1.5 },
  tick: { position: 'absolute', width: 2, height: 16, top: 14, borderRadius: 1, opacity: 0.45 },
  today: { position: 'absolute', width: 4, height: 26, top: 9, borderRadius: 2 },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, top: 8, borderRadius: THUMB / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
