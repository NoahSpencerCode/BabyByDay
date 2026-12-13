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
import type { ArtMode } from '@/features/preferences/artMode';
import { useHandTone } from '@/features/preferences/handTone';
import { env } from '@/lib/env';
import { exitFade, fonts, springs, timings, useCalmMotion, useTheme } from '@/theme';

import manifest from './art.generated.json';
import type { Units } from './sizes';

type Framing = { k: number; viewBox: number[]; hands: Record<string, string> };
const FRAMINGS = manifest.framings as Record<string, Framing>;
type BabyEntry = { framing: string; art: Record<string, string>; thumb: string };
const WEEKS = manifest.weeks as Record<string, { framing: string; fruit: string; thumb: string; baby?: BabyEntry }>;

/** Art files live on the web app; native builds fetch them from the site. */
function artUri(path: string): string {
  return Platform.OS === 'web' ? path : `${env.siteUrl}${path}`;
}

export function hasArt(week: number): boolean {
  return Boolean(WEEKS[String(week)]);
}

/** Whether this week has a drawing of the baby as well as a fruit. */
export function hasBabyArt(week: number): boolean {
  return Boolean(WEEKS[String(week)]?.baby);
}

/** Whether any week has a baby drawing (so the Fruit / Baby switch is worth showing). */
export const anyBabyArt = Object.values(WEEKS).some((entry) => entry.baby);

export function thumbUri(week: number, mode: ArtMode = 'fruit'): string | null {
  const entry = WEEKS[String(week)];
  if (!entry) return null;
  return artUri(mode === 'baby' && entry.baby ? entry.baby.thumb : entry.thumb);
}

/** Height of the picture for a given width (every picture shares one shape). */
export function artHeight(width: number): number {
  return Math.round((width * manifest.card.h) / manifest.card.w);
}

type FruitArtProps = {
  week: number;
  width: number;
  /** Show the week's fruit (default) or the drawing of the baby, when there is one. */
  mode?: ArtMode;
  units?: Units;
  /** Show the drawn ruler (default true). */
  ruler?: boolean;
  label: string;
};

/**
 * This week's fruit (or baby) resting in an adult hand, both at true size. The
 * hand is one picture and what it holds another, so that can settle into the palm.
 */
export function FruitArt({ week, width, mode = 'fruit', units = 'metric', ruler = true, label }: FruitArtProps) {
  const tone = useHandTone();
  const entry = WEEKS[String(week)];
  if (!entry) return null;
  const baby = mode === 'baby' ? entry.baby : undefined;
  const framingName = baby ? baby.framing : entry.framing;
  const subject = baby ? (baby.art[tone] ?? baby.art.medium) : entry.fruit;
  const framing = FRAMINGS[framingName];
  const height = artHeight(width);
  // Display pixels per millimetre at this width.
  const pxPerMm = framing.k * (width / manifest.card.w);
  const hand = artUri(framing.hands[tone] ?? framing.hands.medium);
  // Where the palm's resting point is in the picture: things rock and breathe about it.
  const rest = { x: -framing.viewBox[0] * pxPerMm, y: -framing.viewBox[1] * pxPerMm };

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height }}>
      <HandLayer key={hand} uri={hand} />
      <SubjectLayer key={subject} uri={artUri(subject)} height={height} rest={rest} gentle={Boolean(baby)} />
      {ruler ? <Ruler pxPerMm={pxPerMm} units={units} framing={framingName} width={width} height={height} /> : null}
    </View>
  );
}

/**
 * The hand: fades in once its picture has loaded, and cross-fades when the
 * view pulls back to a wider one (or the skin tone changes).
 */
function HandLayer({ uri }: { uri: string }) {
  const calm = useCalmMotion();
  const [loaded, setLoaded] = useState(false);
  const shown = useSharedValue(calm ? 1 : 0);

  useEffect(() => {
    if (loaded && !calm) shown.set(withTiming(1, timings.calm));
  }, [calm, loaded, shown]);

  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));

  return (
    <Animated.View pointerEvents="none" exiting={calm ? undefined : exitFade} style={[StyleSheet.absoluteFill, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={() => setLoaded(true)} />
    </Animated.View>
  );
}

type SubjectLayerProps = {
  uri: string;
  height: number;
  rest: { x: number; y: number };
  /** The baby settles in softly and breathes; a fruit drops in and rocks. */
  gentle: boolean;
};

/**
 * What the hand holds. Once its picture has loaded, a fruit drops into the palm
 * with a soft bounce and then rocks very gently; the baby fades in, settles,
 * and breathes slowly. Still for reduced motion.
 */
function SubjectLayer({ uri, height, rest, gentle }: SubjectLayerProps) {
  const calm = useCalmMotion();
  const [loaded, setLoaded] = useState(false);
  const drop = useSharedValue(calm ? 1 : 0);
  const sway = useSharedValue(0);

  useEffect(() => {
    if (!loaded || calm) return;
    if (gentle) {
      drop.set(withDelay(80, withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) })));
      sway.set(
        withDelay(
          1000,
          withRepeat(
            withSequence(
              withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
              withTiming(0, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
            ),
            -1,
            false,
          ),
        ),
      );
      return;
    }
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
  }, [calm, drop, gentle, loaded, sway]);

  const style = useAnimatedStyle(() => {
    const d = drop.get();
    if (gentle) {
      return {
        opacity: loaded || calm ? d : 0,
        transform: [{ translateY: (1 - d) * -10 }, { rotate: '0deg' }, { scaleY: 0.97 + d * 0.03 + sway.get() * 0.012 }],
      };
    }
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
    <Animated.View
      pointerEvents="none"
      exiting={calm ? undefined : exitFade}
      style={[StyleSheet.absoluteFill, { transformOrigin: [rest.x, rest.y, 0] }, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={() => setLoaded(true)} />
    </Animated.View>
  );
}

/** A small hand-drawn scale bar in the top corner: proof the picture is true to size. */
function Ruler({ pxPerMm, units, framing, width, height }: { pxPerMm: number; units: Units; framing: string; width: number; height: number }) {
  const { colors } = useTheme();
  const close = framing === 'close';
  const mm = units === 'imperial' ? (close ? 50.8 : 101.6) : close ? 50 : 100;
  const label = units === 'imperial' ? (close ? '2 in' : '4 in') : close ? '5 cm' : '10 cm';
  const ticks = units === 'imperial' ? (close ? 2 : 4) : close ? 5 : 10;
  const len = mm * pxPerMm;
  const x = 10;
  const y = 30;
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
      <SvgText x={x + len / 2} y={y - 11} fontFamily={fonts.bodyHeavy} fontSize={11} fill={colors.inkSoft} textAnchor="middle">
        {label}
      </SvgText>
    </Svg>
  );
}
