import Svg, { G, Path } from 'react-native-svg';

import { palette, useTheme } from '@/theme';

import { seedFrom, sketchPath } from './drawn/sketch';

/**
 * BabyByDay's own drawn icons, on a 24 × 24 grid. Each is ink line art with an
 * optional color "wash" printed slightly off-register underneath, like a
 * two-color risograph, and every line gets a little pencil wobble.
 */
type IconDef = { lines: string[]; wash?: string; washColor?: string };

const heart =
  'M12 20 C 5 15, 3 11.2, 3 8.6 C 3 6, 5 4.4, 7.2 4.4 C 9.2 4.4, 10.8 5.7, 12 7.5 C 13.2 5.7, 14.8 4.4, 16.8 4.4 C 19 4.4, 21 6, 21 8.6 C 21 11.2, 19 15, 12 20 Z';
const circle = (cx: number, cy: number, r: number) =>
  `M ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} Z`;

const ICONS = {
  today: {
    lines: [
      circle(12, 12, 4.4),
      'M12 2.6 V4.9',
      'M12 19.1 V21.4',
      'M2.6 12 H4.9',
      'M19.1 12 H21.4',
      'M5.4 5.4 L7 7',
      'M17 17 L18.6 18.6',
      'M5.4 18.6 L7 17',
      'M17 7 L18.6 5.4',
    ],
    wash: circle(12, 12, 4.6),
    washColor: palette.mango,
  },
  weeks: {
    lines: [
      'M4 7 Q4 5.2 5.8 5.2 H18.2 Q20 5.2 20 7 V18.4 Q20 20.2 18.2 20.2 H5.8 Q4 20.2 4 18.4 Z',
      'M4 9.6 H20',
      'M8 3.4 V6.6',
      'M16 3.4 V6.6',
      'M7.4 13.4 H9.2',
      'M11.1 13.4 H12.9',
      'M14.8 13.4 H16.6',
      'M7.4 16.6 H9.2',
      'M11.1 16.6 H12.9',
    ],
    wash: 'M4 9.6 H20 V18.4 Q20 20.2 18.2 20.2 H5.8 Q4 20.2 4 18.4 Z',
    washColor: palette.seaGlass,
  },
  baby: {
    lines: [
      circle(12, 13.2, 7.2),
      'M12 6 C 13.4 3.9, 15.8 4.6, 14.6 6.6',
      'M8.6 13 Q9.7 14.1 10.8 13',
      'M13.2 13 Q14.3 14.1 15.4 13',
      'M10.6 16.4 Q12 17.6 13.4 16.4',
    ],
    wash: circle(12, 13.2, 7.4),
    washColor: '#FFD2B8',
  },
  predict: {
    lines: [
      circle(12, 10.6, 6.6),
      'M7.2 20.4 H16.8 L15.4 16.8 H8.6 Z',
      'M9.6 7.4 C 10.4 7.9, 10.6 8.8, 10.4 9.8',
      'M14.4 12.2 L15 13.4 L16.2 14 L15 14.6 L14.4 15.8 L13.8 14.6 L12.6 14 L13.8 13.4 Z',
    ],
    wash: circle(12, 10.6, 6.8),
    washColor: palette.sky,
  },
  care: { lines: [heart, 'M8.2 9.8 Q9.2 8 11 8.6'], wash: heart, washColor: palette.coral },
  heart: { lines: [heart], wash: heart, washColor: palette.hibiscus },
  person: {
    lines: [circle(12, 8.4, 3.6), 'M5 20.2 C 5 15.6, 8 13.6, 12 13.6 C 16 13.6, 19 15.6, 19 20.2'],
    wash: circle(12, 8.4, 3.8),
    washColor: palette.mango,
  },
  back: { lines: ['M15 5 L8 12 L15 19'] },
  forward: { lines: ['M9 5 L16 12 L9 19'] },
  down: { lines: ['M5 9 L12 16 L19 9'] },
  up: { lines: ['M5 15 L12 8 L19 15'] },
  check: { lines: ['M4.6 12.6 L9.8 17.6 L19.4 6.8'] },
  close: { lines: ['M6 6 L18 18', 'M18 6 L6 18'] },
  plus: { lines: ['M12 5 V19', 'M5 12 H19'] },
  minus: { lines: ['M5 12 H19'] },
  drop: {
    lines: ['M12 3 C 12 3, 6 10, 6 14.2 C 6 17.7, 8.7 20.6, 12 20.6 C 15.3 20.6, 18 17.7, 18 14.2 C 18 10, 12 3, 12 3 Z', 'M9 14.6 Q9.2 16.8 11 17.6'],
    wash: 'M12 3 C 12 3, 6 10, 6 14.2 C 6 17.7, 8.7 20.6, 12 20.6 C 15.3 20.6, 18 17.7, 18 14.2 C 18 10, 12 3, 12 3 Z',
    washColor: palette.hibiscus,
  },
  flask: {
    lines: [
      'M9.4 3.4 H14.6',
      'M10.4 3.4 V9 L5.4 18.4 Q4.8 20.6 7 20.6 H17 Q19.2 20.6 18.6 18.4 L13.6 9 V3.4',
      'M7.6 14.6 H16.4',
    ],
    wash: 'M7.6 14.6 H16.4 L18.6 18.4 Q19.2 20.6 17 20.6 H7 Q4.8 20.6 5.4 18.4 Z',
    washColor: palette.lagoon,
  },
  flag: {
    lines: [
      'M6 21 V3.4',
      'M6 4.4 C 9 3, 11 6, 14 4.6 C 16 3.6, 17.5 4, 19 4.6 V12 C 17.5 11.4, 16 11.1, 14 12 C 11 13.4, 9 10.6, 6 12',
    ],
    wash: 'M6 4.4 C 9 3, 11 6, 14 4.6 C 16 3.6, 17.5 4, 19 4.6 V12 C 17.5 11.4, 16 11.1, 14 12 C 11 13.4, 9 10.6, 6 12 Z',
    washColor: palette.coral,
  },
  pencil: {
    lines: ['M4 20 L5 15.4 L15.4 5 Q17 3.4 18.6 5 L19 5.4 Q20.6 7 19 8.6 L8.6 19 Z', 'M13.8 6.6 L17.4 10.2'],
    wash: 'M4 20 L5 15.4 L15.4 5 Q17 3.4 18.6 5 L19 5.4 Q20.6 7 19 8.6 L8.6 19 Z',
    washColor: palette.mango,
  },
  mail: {
    lines: ['M3.4 6.6 Q3.4 5 5 5 H19 Q20.6 5 20.6 6.6 V17.4 Q20.6 19 19 19 H5 Q3.4 19 3.4 17.4 Z', 'M4 6 L12 12.6 L20 6'],
    wash: 'M3.4 6.6 Q3.4 5 5 5 H19 Q20.6 5 20.6 6.6 V17.4 Q20.6 19 19 19 H5 Q3.4 19 3.4 17.4 Z',
    washColor: palette.seaGlass,
  },
  lock: {
    lines: [
      'M6 11.4 Q6 10.6 6.8 10.6 H17.2 Q18 10.6 18 11.4 V19.6 Q18 20.4 17.2 20.4 H6.8 Q6 20.4 6 19.6 Z',
      'M8.6 10.6 V7.8 C 8.6 5.4, 10 4, 12 4 C 14 4, 15.4 5.4, 15.4 7.8 V10.6',
      'M12 14.2 V16.6',
    ],
    wash: 'M6 11.4 Q6 10.6 6.8 10.6 H17.2 Q18 10.6 18 11.4 V19.6 Q18 20.4 17.2 20.4 H6.8 Q6 20.4 6 19.6 Z',
    washColor: palette.mango,
  },
  trash: {
    lines: ['M4.6 7 H19.4', 'M9.4 7 V4.8 H14.6 V7', 'M6.4 7 L7.4 20.2 H16.6 L17.6 7', 'M10 10.6 V16.6', 'M14 10.6 V16.6'],
  },
  globe: {
    lines: [
      circle(12, 12, 8.6),
      'M12 3.4 C 8.4 7, 8.4 17, 12 20.6 C 15.6 17, 15.6 7, 12 3.4',
      'M3.4 12 H20.6',
      'M5.2 7.6 C 9 9, 15 9, 18.8 7.6',
      'M5.2 16.4 C 9 15, 15 15, 18.8 16.4',
    ],
    wash: circle(12, 12, 8.8),
    washColor: palette.seaGlass,
  },
  ruler: {
    lines: ['M3 15.6 L15.6 3 L21 8.4 L8.4 21 Z', 'M7 11.6 L9 13.6', 'M10 8.6 L11.4 10', 'M13 5.6 L15 7.6', 'M5.6 14.2 L7 15.6'],
    wash: 'M3 15.6 L15.6 3 L21 8.4 L8.4 21 Z',
    washColor: palette.mango,
  },
  weight: {
    lines: ['M7 9 H17 L19 20.2 H5 Z', 'M9.4 9 V7.4 C 9.4 4.8, 14.6 4.8, 14.6 7.4 V9'],
    wash: 'M7 9 H17 L19 20.2 H5 Z',
    washColor: palette.coral,
  },
  info: { lines: [circle(12, 12, 8.6), 'M12 11 V16.4', 'M12 7.6 L12 7.8'] },
  phone: {
    lines: [
      'M6.6 3.4 H9.4 L11 8 L9 9.6 C 10 12, 12 14, 14.4 15 L16 13 L20.6 14.6 V17.4 Q20.6 20.6 17.4 20.6 C 10 20, 4 14, 3.4 6.6 Q3.4 3.4 6.6 3.4 Z',
    ],
    wash: 'M6.6 3.4 H9.4 L11 8 L9 9.6 C 10 12, 12 14, 14.4 15 L16 13 L20.6 14.6 V17.4 Q20.6 20.6 17.4 20.6 C 10 20, 4 14, 3.4 6.6 Q3.4 3.4 6.6 3.4 Z',
    washColor: palette.coral,
  },
  sparkle: {
    lines: ['M12 3 C 12.6 8.4, 15.6 11.4, 21 12 C 15.6 12.6, 12.6 15.6, 12 21 C 11.4 15.6, 8.4 12.6, 3 12 C 8.4 11.4, 11.4 8.4, 12 3 Z'],
    wash: 'M12 3 C 12.6 8.4, 15.6 11.4, 21 12 C 15.6 12.6, 12.6 15.6, 12 21 C 11.4 15.6, 8.4 12.6, 3 12 C 8.4 11.4, 11.4 8.4, 12 3 Z',
    washColor: palette.mango,
  },
  moon: {
    lines: ['M15 3.6 C 8.8 4.2, 5.4 10.4, 7.8 15.6 C 10 20.4, 16.4 21.8, 20.4 18.2 C 14.8 18.6, 10.6 13.4, 12.2 8 C 12.8 6, 13.8 4.6, 15 3.6 Z'],
    wash: 'M15 3.6 C 8.8 4.2, 5.4 10.4, 7.8 15.6 C 10 20.4, 16.4 21.8, 20.4 18.2 C 14.8 18.6, 10.6 13.4, 12.2 8 C 12.8 6, 13.8 4.6, 15 3.6 Z',
    washColor: palette.mango,
  },
  leaf: {
    lines: ['M5 19 C 5 10, 10 5, 19.6 4.4 C 19 14, 14 19, 5 19 Z', 'M5 19 L14 10'],
    wash: 'M5 19 C 5 10, 10 5, 19.6 4.4 C 19 14, 14 19, 5 19 Z',
    washColor: palette.palm,
  },
  shield: {
    lines: ['M12 3 L19.4 6 V11.4 C 19.4 16, 16.4 19.4, 12 21 C 7.6 19.4, 4.6 16, 4.6 11.4 V6 Z', 'M8.6 12 L11 14.4 L15.6 9.6'],
    wash: 'M12 3 L19.4 6 V11.4 C 19.4 16, 16.4 19.4, 12 21 C 7.6 19.4, 4.6 16, 4.6 11.4 V6 Z',
    washColor: palette.seaGlass,
  },
  bell: {
    lines: ['M6 16.6 C 7.4 15, 7 12.4, 7 10.4 C 7 7.4, 9.2 5.2, 12 5.2 C 14.8 5.2, 17 7.4, 17 10.4 C 17 12.4, 16.6 15, 18 16.6 Z', 'M10.4 19.2 Q12 20.6 13.6 19.2', 'M12 3.4 V5.2'],
  },
  signOut: {
    lines: ['M13.6 4.4 H6.6 Q5 4.4 5 6 V18 Q5 19.6 6.6 19.6 H13.6', 'M10.4 12 H20', 'M16.6 8.6 L20 12 L16.6 15.4'],
  },
  refresh: { lines: ['M19.2 12 A7.2 7.2 0 1 1 16.6 6.4', 'M16.4 2.8 L16.8 6.6 L13 7'] },
  island: {
    lines: [
      'M2.6 19.4 C 6 16.4, 18 16.4, 21.4 19.4',
      'M11.4 17.2 C 11.8 13, 11.2 9.6, 10 7.2',
      'M10 7.2 C 7.6 5.6, 5 6.2, 3.6 8',
      'M10 7.2 C 12 5, 15 5.2, 16.6 7',
      'M10 7.2 C 9.6 4.6, 11 3, 13 2.8',
      'M10 7.2 C 13 7.6, 14.6 9.4, 14.8 11.4',
    ],
    wash: 'M2.6 19.4 C 6 16.4, 18 16.4, 21.4 19.4 Z',
    washColor: palette.sand,
  },
  wave: { lines: ['M2.6 9.4 Q5 7, 7.4 9.4 T 12.2 9.4 T 17 9.4 T 21.4 9.4', 'M2.6 15 Q5 12.6, 7.4 15 T 12.2 15 T 17 15 T 21.4 15'] },
} satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  /** The off-register color wash (default: on, in the icon's own color). */
  wash?: boolean | string;
  strokeWidth?: number;
};

export function Icon({ name, size = 24, color, wash = true, strokeWidth = 1.8 }: IconProps) {
  const { colors } = useTheme();
  const def: IconDef = ICONS[name];
  const ink = color ?? colors.ink;
  const washColor = typeof wash === 'string' ? wash : def.washColor;
  const options = { stroke: ink, strokeWidth, roughness: 0.55, bowing: 0.4, maxOffset: 0.45, single: true };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      {wash && def.wash && washColor ? (
        <G transform="translate(1 1.1)">
          {sketchPath(def.wash, { ...options, seed: seedFrom(`${name}-wash`), fill: washColor, stroke: 'none', strokeWidth: 0 }).map(
            (p, i) => (p.fill && p.fill !== 'none' ? <Path key={i} d={p.d} fill={p.fill} /> : null),
          )}
        </G>
      ) : null}
      {def.lines.flatMap((line, li) =>
        sketchPath(line, { ...options, seed: seedFrom(`${name}-${li}`) }).map((p, i) => (
          <Path
            key={`${li}-${i}`}
            d={p.d}
            fill="none"
            stroke={ink}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )),
      )}
    </Svg>
  );
}
