import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { seedFrom, sketchPath } from '@/components/drawn/sketch';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { Text } from '@/components/Text';
import { palette, spacing, useCalmMotion, useTheme } from '@/theme';

type SunProgressProps = {
  /** 0 at the start of pregnancy, 1 on the due date. */
  progress: number;
  daysToGo: number;
  /** Short due-date label for the right-hand end, e.g. "Jun 4". */
  dueLabel: string;
};

const SUN = 40;

/**
 * The pregnancy as one day's sky: the sun rises from the left horizon at the
 * start and sets into the lagoon on the due date. On arrival it climbs to
 * today's place along a dotted arc while the days-to-go count settles.
 */
export function SunProgress({ progress, daysToGo, dueLabel }: SunProgressProps) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useCalmMotion();
  const [width, setWidth] = useState(0);
  const p = Math.max(0, Math.min(1, progress));
  const climb = useSharedValue(reduceMotion ? p : 0);
  const spin = useSharedValue(0);
  const drift = useSharedValue(0);
  const glow = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    climb.set(withDelay(250, withTiming(p, { duration: 1600, easing: Easing.out(Easing.cubic) })));
    // The travelled path inks itself in once the sun arrives.
    glow.set(withDelay(1500, withTiming(1, { duration: 500 })));
  }, [climb, glow, p]);

  useEffect(() => {
    if (reduceMotion) return;
    spin.set(withRepeat(withTiming(1, { duration: 24000, easing: Easing.linear }), -1, false));
    drift.set(withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false));
  }, [drift, reduceMotion, spin]);

  const height = Math.round(width * 0.5);
  const horizon = height * 0.8;
  const pad = SUN * 0.6;
  const cx = width / 2;
  const rx = width / 2 - pad;
  const ry = horizon - SUN * 0.7;

  const sunStyle = useAnimatedStyle(() => {
    const t = climb.get();
    const x = cx - rx * Math.cos(Math.PI * t);
    const y = horizon - ry * Math.sin(Math.PI * t);
    return { transform: [{ translateX: x - SUN / 2 }, { translateY: y - SUN / 2 }] };
  });
  const raysStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get() * 360}deg` }] }));
  const trailStyle = useAnimatedStyle(() => ({ opacity: glow.get() }));
  const wavesStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -drift.get() * 60 }] }));

  const onLayout = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));

  // The part of the arc already travelled, as a smooth line.
  const trail: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = (p * i) / 48;
    const x = cx - rx * Math.cos(Math.PI * t);
    const y = horizon - ry * Math.sin(Math.PI * t);
    trail.push(`${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  const sea = width
    ? sketchPath(
        `M 0 ${horizon} C ${width * 0.2} ${horizon - 5}, ${width * 0.35} ${horizon + 5}, ${width * 0.5} ${horizon} S ${width * 0.8} ${horizon - 5}, ${width} ${horizon} L ${width} ${height} L 0 ${height} Z`,
        { seed: seedFrom('sun-sea'), fill: scheme === 'dark' ? colors.wash.sea : palette.seaGlass, stroke: colors.ink, strokeWidth: 2, roughness: 0.8 },
      )
    : [];

  const waves: string[] = [];
  for (let x = -60; x < width + 120; x += 60) {
    waves.push(`M ${x} ${horizon + 13} q 7 -5 14 0 t 14 0`);
    waves.push(`M ${x + 30} ${horizon + 25} q 8 -5 16 0 t 16 0`);
  }

  return (
    <View onLayout={onLayout} style={[styles.frame, { height: height || 160 }]}>
      {width ? (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Path
              d={`M ${cx - rx} ${horizon} A ${rx} ${ry} 0 0 1 ${cx + rx} ${horizon}`}
              stroke={colors.inkFaint}
              strokeWidth={2.4}
              strokeDasharray="1 8"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, trailStyle]} pointerEvents="none">
            <Svg width={width} height={height}>
              <Path d={trail.join(' ')} stroke={palette.mango} strokeWidth={4} strokeLinecap="round" fill="none" />
            </Svg>
          </Animated.View>
          <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
            <Svg width={width} height={height}>
              {sea.map((path, i) => (
                <Path
                  key={i}
                  d={path.d}
                  fill={path.fill && path.fill !== 'none' ? path.fill : 'none'}
                  stroke={path.stroke && path.stroke !== 'none' ? path.stroke : 'none'}
                  strokeWidth={path.strokeWidth}
                  strokeLinecap="round"
                />
              ))}
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, wavesStyle]}>
              <Svg width={width + 120} height={height}>
                <Path d={waves.join(' ')} stroke={scheme === 'dark' ? colors.primary : palette.lagoonDeep} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.7} />
              </Svg>
            </Animated.View>
          </View>
          <Animated.View style={[styles.sun, sunStyle]} pointerEvents="none">
            <Animated.View style={[StyleSheet.absoluteFill, raysStyle]}>
              <Svg width={SUN} height={SUN} viewBox="0 0 40 40">
                {Array.from({ length: 10 }, (_, i) => {
                  const a = (i / 10) * Math.PI * 2;
                  const r1 = 13.5;
                  const r2 = i % 2 ? 17 : 19.5;
                  return (
                    <Path
                      key={i}
                      d={`M ${20 + Math.cos(a) * r1} ${20 + Math.sin(a) * r1} L ${20 + Math.cos(a) * r2} ${20 + Math.sin(a) * r2}`}
                      stroke={palette.sunset}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                    />
                  );
                })}
              </Svg>
            </Animated.View>
            <Svg width={SUN} height={SUN} viewBox="0 0 40 40">
              <Circle cx={20} cy={20} r={10.5} fill={palette.mango} stroke={colors.ink} strokeWidth={2} />
              <Path d="M 14.5 17 Q 15.5 13.5 19 13" stroke="#FFF6DD" strokeWidth={2} strokeLinecap="round" fill="none" />
            </Svg>
          </Animated.View>
          <View style={[styles.center, { top: horizon * 0.42, width }]} pointerEvents="none">
            {daysToGo > 0 ? (
              <>
                <AnimatedNumber value={daysToGo} variant="hero" delay={250} duration={1600} />
                <Text variant="smallStrong" tone="soft">
                  {daysToGo === 1 ? 'day to go' : 'days to go'}
                </Text>
              </>
            ) : (
              <Text variant="heading" align="center">
                {daysToGo === 0 ? 'Due today!' : `${-daysToGo} ${daysToGo === -1 ? 'day' : 'days'} past due`}
              </Text>
            )}
          </View>
          <View style={[styles.ends, { top: horizon - 26, width }]} pointerEvents="none">
            <Text variant="caption" tone="soft">
              Start
            </Text>
            <Text variant="caption" tone="soft">
              {dueLabel}
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wide screens get a sky no taller than a phone's.
  frame: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  clip: { overflow: 'hidden' },
  sun: { position: 'absolute', left: 0, top: 0, width: SUN, height: SUN },
  center: { position: 'absolute', left: 0, alignItems: 'center', gap: spacing.xxs },
  ends: { position: 'absolute', left: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.xs },
});
