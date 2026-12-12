import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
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
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

import { seedFrom, sketchPath, type SketchPath } from '@/components/drawn/sketch';
import { fonts, springs, useCalmMotion, useTheme } from '@/theme';

import type { Fruit } from './sizes';

/**
 * This week's fruit resting on an open adult hand, both drawn to the same
 * true scale (the hand is 18.5 cm from wrist crease to fingertip, with an
 * 8.3 cm palm). Seeds too small to see get a magnifying glass.
 *
 * PROVISIONAL: simple drawn fruit shapes stand in until Phase 2's fruit art.
 * Drawing units are millimetres.
 */

// A right hand, palm up, seen from above: fingers point up the page and the thumb is on the right.
const HAND_OUTLINE = [
  'M 14 240 C 13 215, 12 200, 12 185',
  'C 8 160, 3 130, 4 104',
  'C 4 80, 3 60, 4 52 C 4 44, 8 40, 11.5 40 C 15.5 40, 19 44, 19 50',
  'C 19 70, 19 86, 21 96',
  'C 22 80, 22 40, 22.5 22 C 22.5 14, 27 10, 31.5 10 C 36 10, 40.5 14, 40.5 22',
  'C 40.5 50, 41 75, 41.5 88',
  'C 42 70, 42 30, 42.5 11 C 42.5 4, 47 0, 52 0 C 57 0, 61.5 4, 61.5 11',
  'C 61.5 40, 62 70, 62.5 88',
  'C 63 70, 63 40, 63.5 24 C 63.5 17, 68 13, 72.5 13 C 77 13, 81.5 17, 81.5 24',
  'C 81.5 55, 82 85, 84 112',
  'C 92 108, 100 100, 106 96 C 113 91, 122 95, 123 103 C 124 110, 119 114, 114 117',
  'C 104 125, 92 140, 86 152 C 82 160, 79 166, 76 172',
  'C 74 178, 72 182, 72 185 C 72 205, 71 222, 70 240',
].join(' ');
const HAND_FILL = `${HAND_OUTLINE} L 14 240 Z`;
const HAND_CREASES = [
  'M 6 120 C 22 116, 42 113, 62 105',
  'M 82 123 C 64 127, 40 133, 20 142',
  'M 82 121 C 70 137, 66 156, 70 174',
  'M 24 62 Q 31 64.5 39 62',
  'M 24 38 Q 31 40 39 38',
  'M 44 58 Q 52 60.5 60 58',
  'M 44 32 Q 52 34 60 32',
  'M 65 64 Q 72.5 66.5 80 64',
  'M 65 40 Q 72.5 42 80 40',
  'M 6 76 Q 11.5 78 17 76',
  'M 100 106 Q 106 104 110 100',
];
const HAND_BOX = { minX: 0, minY: -2, maxX: 126, maxY: 232 };
/** Where a fruit rests: the middle of the palm. */
const REST = { x: 46, y: 136 };

const MAGNIFIER = { x: 98, y: 44, r: 30 };

/** Darkens (negative) or lightens (positive) a #RRGGBB color. */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} Z`;

type Shape = { d: string; fill?: string; stroke?: string; width?: number };

/** The fruit as a few drawn shapes, centred on (cx, cy), at `scale` × its real size. */
function fruitShapes(fruit: Fruit, cx: number, cy: number, scale: number, ink: string): Shape[] {
  const L = fruit.lengthCm * 10 * scale;
  const W = fruit.widthCm * 10 * scale;
  const rx = W / 2;
  const ry = L / 2;
  const dark = shade(fruit.color, -0.35);
  const light = shade(fruit.color, 0.45);
  const body = ellipse(cx, cy, rx, ry);
  const highlight: Shape = {
    d: `M ${cx - rx * 0.55} ${cy - ry * 0.2} Q ${cx - rx * 0.5} ${cy - ry * 0.62} ${cx - rx * 0.12} ${cy - ry * 0.72}`,
    stroke: light,
    width: 2.4,
  };
  const leaf: Shape = {
    d: `M ${cx} ${cy - ry} C ${cx + rx * 0.3} ${cy - ry - ry * 0.35}, ${cx + rx * 0.75} ${cy - ry - ry * 0.2}, ${cx + rx * 0.85} ${cy - ry - ry * 0.05} C ${cx + rx * 0.5} ${cy - ry + ry * 0.05}, ${cx + rx * 0.2} ${cy - ry + ry * 0.02}, ${cx} ${cy - ry} Z`,
    fill: '#5FAE4F',
  };

  switch (fruit.shape) {
    case 'seed':
      return [{ d: body, fill: fruit.color }];
    case 'banana': {
      const d = `M ${cx - L * 0.48} ${cy - W * 0.9} C ${cx - L * 0.2} ${cy + W * 1.4}, ${cx + L * 0.25} ${cy + W * 1.3}, ${cx + L * 0.5} ${cy - W * 0.6} C ${cx + L * 0.25} ${cy + W * 0.4}, ${cx - L * 0.2} ${cy + W * 0.45}, ${cx - L * 0.48} ${cy - W * 0.9} Z`;
      return [{ d, fill: fruit.color }, { d: `M ${cx + L * 0.47} ${cy - W * 0.75} L ${cx + L * 0.53} ${cy - W * 0.95}`, stroke: '#5A4630', width: 3 }];
    }
    case 'bananas': {
      const shapes: Shape[] = [];
      for (let i = 0; i < 5; i++) {
        const a = -0.5 + i * 0.25;
        const bx = cx + Math.sin(a) * L * 0.08;
        const by = cy + (i - 2) * W * 0.08;
        const len = L * 0.95;
        const wid = W * 0.24;
        shapes.push({
          d: `M ${bx - len * 0.48} ${by - wid * 0.9} C ${bx - len * 0.2} ${by + wid * 1.4}, ${bx + len * 0.25} ${by + wid * 1.3}, ${bx + len * 0.5} ${by - wid * 0.6} C ${bx + len * 0.25} ${by + wid * 0.4}, ${bx - len * 0.2} ${by + wid * 0.45}, ${bx - len * 0.48} ${by - wid * 0.9} Z`,
          fill: i % 2 ? fruit.color : shade(fruit.color, -0.08),
        });
      }
      return shapes;
    }
    case 'spiky': {
      const spikes: string[] = [];
      const count = Math.max(10, Math.round((rx + ry) / 5));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const x = cx + Math.cos(a) * rx;
        const y = cy + Math.sin(a) * ry;
        const nx = Math.cos(a) * Math.min(rx, ry) * 0.16;
        const ny = Math.sin(a) * Math.min(rx, ry) * 0.16;
        spikes.push(`M ${x - ny * 0.5} ${y + nx * 0.5} L ${x + nx} ${y + ny} L ${x + ny * 0.5} ${y - nx * 0.5}`);
      }
      return [{ d: spikes.join(' '), fill: dark }, { d: body, fill: fruit.color }, highlight];
    }
    case 'hairy': {
      const hairs: string[] = [];
      const count = Math.max(14, Math.round((rx + ry) / 2.4));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const x = cx + Math.cos(a) * rx;
        const y = cy + Math.sin(a) * ry;
        const len = Math.min(rx, ry) * 0.28;
        hairs.push(`M ${x} ${y} q ${Math.cos(a + 0.6) * len} ${Math.sin(a + 0.6) * len} ${Math.cos(a) * len} ${Math.sin(a) * len}`);
      }
      return [{ d: body, fill: fruit.color }, { d: hairs.join(' '), stroke: dark, width: 1.6 }, highlight];
    }
    case 'striped': {
      const stripes: string[] = [];
      for (let i = -2; i <= 2; i++) {
        const x = cx + (i / 2.6) * rx;
        const k = Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
        stripes.push(`M ${x} ${cy - ry * k * 0.92} C ${x + rx * 0.12} ${cy - ry * 0.3}, ${x - rx * 0.12} ${cy + ry * 0.3}, ${x} ${cy + ry * k * 0.92}`);
      }
      return [{ d: body, fill: fruit.color }, { d: stripes.join(' '), stroke: shade(fruit.color, -0.45), width: 3.2 }, highlight];
    }
    case 'crowned': {
      const crown: string[] = [];
      for (let i = -3; i <= 3; i++) {
        const bx = cx + i * rx * 0.12;
        crown.push(
          `M ${bx - rx * 0.12} ${cy - ry * 0.92} Q ${cx + i * rx * 0.3} ${cy - ry - L * 0.25} ${cx + i * rx * 0.42} ${cy - ry - L * (0.42 - Math.abs(i) * 0.05)} Q ${cx + i * rx * 0.2} ${cy - ry - L * 0.1} ${bx + rx * 0.12} ${cy - ry * 0.92} Z`,
        );
      }
      const lattice: string[] = [];
      for (let i = -3; i <= 3; i++) {
        lattice.push(`M ${cx + i * rx * 0.33 - rx * 0.5} ${cy - ry * 0.8} L ${cx + i * rx * 0.33 + rx * 0.5} ${cy + ry * 0.8}`);
        lattice.push(`M ${cx + i * rx * 0.33 + rx * 0.5} ${cy - ry * 0.8} L ${cx + i * rx * 0.33 - rx * 0.5} ${cy + ry * 0.8}`);
      }
      return [
        { d: crown.join(' '), fill: '#4E9A47' },
        { d: body, fill: fruit.color },
        { d: lattice.join(' '), stroke: shade(fruit.color, -0.3), width: 1.4 },
      ];
    }
    case 'ribbed': {
      const ribs: string[] = [];
      for (const k of [-0.55, 0, 0.55]) {
        ribs.push(`M ${cx + k * rx} ${cy - ry * 0.9 * Math.sqrt(1 - k * k)} Q ${cx + k * rx * 1.25} ${cy} ${cx + k * rx} ${cy + ry * 0.9 * Math.sqrt(1 - k * k)}`);
      }
      return [{ d: body, fill: fruit.color }, { d: ribs.join(' '), stroke: dark, width: 1.8 }, highlight];
    }
    case 'oval':
    case 'round':
    default:
      return [{ d: body, fill: fruit.color }, highlight, leaf, { d: `M ${cx} ${cy - ry} l ${-rx * 0.05} ${-ry * 0.12}`, stroke: ink, width: 2 }];
  }
}

type FruitInHandProps = {
  fruit: Fruit;
  /** Width of the drawing in px; the height follows. */
  width: number;
  skin?: string;
};

export function FruitInHand({ fruit, width, skin = '#E9B894' }: FruitInHandProps) {
  const { colors } = useTheme();
  const ink = colors.ink;
  const tiny = fruit.lengthCm < 0.8;

  // The view grows to fit fruits bigger than the hand, so both stay at true scale.
  const L = fruit.lengthCm * 10;
  const W = fruit.widthCm * 10;
  const reach = fruit.shape === 'crowned' ? L * 0.95 : L / 2;
  const box = {
    minX: Math.min(HAND_BOX.minX, REST.x - Math.max(W, fruit.shape === 'banana' || fruit.shape === 'bananas' ? L : W) / 2 - 6),
    minY: Math.min(HAND_BOX.minY, REST.y - reach - 8),
    maxX: Math.max(HAND_BOX.maxX, REST.x + Math.max(W, fruit.shape === 'banana' || fruit.shape === 'bananas' ? L : W) / 2 + 6),
    maxY: Math.max(HAND_BOX.maxY, REST.y + L / 2 + 8),
  };
  if (tiny) box.maxX = Math.max(box.maxX, MAGNIFIER.x + MAGNIFIER.r + 8);
  const vbW = box.maxX - box.minX;
  const vbH = box.maxY - box.minY;
  const height = (width * vbH) / vbW;

  const base = { roughness: 0.9, bowing: 0.6, maxOffset: 1.2, strokeWidth: 2, stroke: ink };
  const render = (paths: SketchPath[], key: string, width2 = 2) =>
    paths.map((p, i) => (
      <Path
        key={`${key}-${i}`}
        d={p.d}
        fill={p.fill && p.fill !== 'none' ? p.fill : 'none'}
        stroke={p.stroke && p.stroke !== 'none' ? p.stroke : 'none'}
        strokeWidth={p.stroke && p.stroke !== 'none' ? width2 : 0}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    ));

  const drawShapes = (shapes: Shape[], key: string) =>
    shapes.flatMap((shape, i) => {
      const opts = {
        ...base,
        seed: seedFrom(`${fruit.name}-${key}-${i}`),
        fill: shape.fill,
        stroke: shape.stroke ?? (shape.fill ? ink : 'none'),
      };
      return render(sketchPath(shape.d, opts), `${key}-${i}`, shape.width ?? 2);
    });

  const zoom = tiny ? Math.max(4, Math.round(24 / (L || 1) / 5) * 5) : 1;

  const viewBox = `${box.minX} ${box.minY} ${vbW} ${vbH}`;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${fruit.name} resting on an open adult hand, drawn at true size`}
      style={{ width, height }}>
      <Svg width={width} height={height} viewBox={viewBox}>
        <G transform="translate(3 4)">
          {render(sketchPath(HAND_FILL, { ...base, seed: 501, fill: colors.paperDeep, stroke: 'none', strokeWidth: 0 }), 'shadow')}
        </G>
        {render(sketchPath(HAND_FILL, { ...base, seed: 502, fill: skin, stroke: 'none', strokeWidth: 0 }), 'skin')}
        {render(sketchPath(HAND_OUTLINE, { ...base, seed: 503 }), 'outline', 2.2)}
        {HAND_CREASES.map((d, i) =>
          render(sketchPath(d, { ...base, seed: 510 + i, stroke: shade(skin, -0.3), single: true }), `crease-${i}`, 1.2),
        )}
      </Svg>
      {/* The fruit is its own layer so it can drop into the palm (again whenever the week changes). */}
      <FruitDrop key={fruit.name} width={width} height={height} pivotY={(REST.y - box.minY) / vbH}>
        <Svg width={width} height={height} viewBox={viewBox}>
          {drawShapes(fruitShapes(fruit, REST.x, REST.y, 1, ink), 'fruit')}
          {tiny ? (
            <G>
              {render(
                sketchPath(`M ${REST.x + 3} ${REST.y - 3} L ${MAGNIFIER.x - MAGNIFIER.r * 0.7} ${MAGNIFIER.y + MAGNIFIER.r * 0.7}`, {
                  ...base,
                  seed: 520,
                  single: true,
                }),
                'mag-line',
                1.4,
              )}
              {render(sketchPath(ellipse(MAGNIFIER.x, MAGNIFIER.y, MAGNIFIER.r, MAGNIFIER.r), { ...base, seed: 521, fill: colors.card }), 'mag', 2.6)}
              {drawShapes(fruitShapes(fruit, MAGNIFIER.x, MAGNIFIER.y, zoom, ink), 'zoom')}
              <SvgText
                x={MAGNIFIER.x}
                y={MAGNIFIER.y + MAGNIFIER.r + 12}
                fontFamily={fonts.bodyHeavy}
                fontSize={11}
                textAnchor="middle"
                fill={colors.inkSoft}>
                {`×${zoom}`}
              </SvgText>
            </G>
          ) : null}
        </Svg>
      </FruitDrop>
    </View>
  );
}

/**
 * Drops the fruit into the palm with a soft bounce, then lets it rock very
 * gently, as if the hand were breathing. Still for reduced motion.
 */
function FruitDrop({ children, width, height, pivotY }: { children: ReactNode; width: number; height: number; pivotY: number }) {
  const reduceMotion = useCalmMotion();
  const drop = useSharedValue(reduceMotion ? 1 : 0);
  const sway = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    drop.set(withDelay(180, withSpring(1, springs.wobbly)));
    sway.set(
      withDelay(
        1400,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
            withTiming(-1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          true,
        ),
      ),
    );
  }, [drop, reduceMotion, sway]);

  const style = useAnimatedStyle(() => {
    const d = drop.get();
    return {
      opacity: Math.min(1, d * 4),
      transform: [
        { translateY: (1 - d) * -height * 0.35 - sway.get() * 1.5 },
        { rotate: `${sway.get() * 1.6}deg` },
        { scaleY: 1 + (d > 1 ? (d - 1) * -0.6 : 0) },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width, height, transformOrigin: `50% ${Math.round(pivotY * 100)}%` }, style]}>
      {children}
    </Animated.View>
  );
}
