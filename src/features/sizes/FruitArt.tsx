import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { seedFrom, sketchPath } from '@/components/drawn/sketch';
import { useHandTone } from '@/features/preferences/handTone';
import { env } from '@/lib/env';
import { fonts, springs, useCalmMotion, useTheme } from '@/theme';

import manifest from './art.generated.json';
import type { Units } from './sizes';

type Framing = { k: number; viewBox: number[]; mode: string; hands: Record<string, string> };
const FRAMINGS = manifest.framings as Record<string, Framing>;
const WEEKS = manifest.weeks as Record<string, { framing: string; fruit: string; thumb: string }>;

/** Art files live on the web app; native builds fetch them from the site. */
function artUri(path: string): string {
  return Platform.OS === 'web' ? path : `${env.siteUrl}${path}`;
}

export function hasArt(week: number): boolean {
  return Boolean(WEEKS[String(week)]);
}

export function thumbUri(week: number): string | null {
  const entry = WEEKS[String(week)];
  return entry ? artUri(entry.thumb) : null;
}

/** Height of the picture for a given width (every picture shares one shape). */
export function artHeight(width: number): number {
  return Math.round((width * manifest.card.h) / manifest.card.w);
}

type FruitArtProps = {
  week: number;
  width: number;
  units?: Units;
  /** Show the drawn ruler (default true). */
  ruler?: boolean;
  label: string;
};

/**
 * This week's fruit resting on adult hands, both at true size: the hands are
 * one picture, the fruit another, so the fruit can drop into the palm.
 */
export function FruitArt({ week, width, units = 'metric', ruler = true, label }: FruitArtProps) {
  const tone = useHandTone();
  const entry = WEEKS[String(week)];
  if (!entry) return null;
  const framing = FRAMINGS[entry.framing];
  const height = artHeight(width);
  // Display pixels per millimetre at this width.
  const pxPerMm = framing.k * (width / manifest.card.w);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height }}>
      <Image source={{ uri: artUri(framing.hands[tone] ?? framing.hands.medium) }} style={StyleSheet.absoluteFill} resizeMode="contain" />
      <FruitLayer key={`${week}-${entry.fruit}`} uri={artUri(entry.fruit)} height={height} />
      {ruler ? <Ruler pxPerMm={pxPerMm} units={units} framing={entry.framing} width={width} height={height} /> : null}
    </View>
  );
}

/**
 * The fruit layer: once its picture has loaded it drops into the palm with a
 * soft bounce, then rocks very gently. Still for reduced motion.
 */
function FruitLayer({ uri, height }: { uri: string; height: number }) {
  const calm = useCalmMotion();
  const [loaded, setLoaded] = useState(false);
  const drop = useSharedValue(calm ? 1 : 0);
  const sway = useSharedValue(0);

  useEffect(() => {
    if (!loaded || calm) return;
    drop.set(withDelay(80, withSpring(1, springs.wobbly)));
    sway.set(
      withDelay(
        1300,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
            withTiming(-1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          true,
        ),
      ),
    );
  }, [calm, drop, loaded, sway]);

  const style = useAnimatedStyle(() => {
    const d = drop.get();
    return {
      opacity: loaded || calm ? Math.min(1, d * 4) : 0,
      transform: [
        { translateY: (1 - d) * -height * 0.3 - sway.get() * 1.2 },
        { rotate: `${sway.get() * 1.4}deg` },
        { scaleY: 1 + (d > 1 ? (d - 1) * -0.5 : 0) },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={() => setLoaded(true)} />
    </Animated.View>
  );
}

/** A small hand-drawn scale bar in the corner: proof the picture is true to size. */
function Ruler({ pxPerMm, units, framing, width, height }: { pxPerMm: number; units: Units; framing: string; width: number; height: number }) {
  const { colors } = useTheme();
  const close = framing === 'one';
  const mm = units === 'imperial' ? (close ? 50.8 : 101.6) : close ? 50 : 100;
  const label = units === 'imperial' ? (close ? '2 in' : '4 in') : close ? '5 cm' : '10 cm';
  const ticks = units === 'imperial' ? (close ? 2 : 4) : close ? 5 : 10;
  const len = mm * pxPerMm;
  const x = width - len - 14;
  const y = height - 16;
  const bar = sketchPath(`M ${x} ${y} L ${x + len} ${y}`, { seed: seedFrom(`ruler-${framing}-${units}`), stroke: colors.ink, strokeWidth: 2, single: true, maxOffset: 0.8, roughness: 0.6 });
  const tickPaths = Array.from({ length: ticks + 1 }, (_, i) => {
    const tx = x + (len * i) / ticks;
    const tall = i === 0 || i === ticks || (units === 'metric' && i === ticks / 2);
    return `M ${tx} ${y} L ${tx} ${y - (tall ? 7 : 4)}`;
  }).join(' ');

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {bar.map((p, i) => (
        <Path key={i} d={p.d} stroke={colors.ink} strokeWidth={2} strokeLinecap="round" fill="none" />
      ))}
      <Path d={tickPaths} stroke={colors.ink} strokeWidth={1.4} strokeLinecap="round" />
      <SvgText x={x + len / 2} y={y - 10} fontFamily={fonts.bodyHeavy} fontSize={11} fill={colors.inkSoft} textAnchor="middle">
        {label}
      </SvgText>
    </Svg>
  );
}
