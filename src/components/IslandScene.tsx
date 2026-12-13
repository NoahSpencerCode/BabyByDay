import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { isDaytime } from '@/lib/daylight';
import { palette, useTheme } from '@/theme';

/**
 * A small hand-drawn island: sun (or moon), sea, a sandy island and a palm.
 * Lines are slightly irregular on purpose, like ink on paper.
 */
export function IslandScene({ width = 340 }: { width?: number }) {
  const { colors, scheme } = useTheme();
  const night = scheme === 'dark';
  // The sky follows the clock (like the background); the colors follow light or dark mode.
  const moonUp = !isDaytime();
  const starColor = night ? '#FFF4DD' : palette.mango;
  const ink = colors.ink;
  const height = (width * 220) / 360;

  return (
    <Svg width={width} height={height} viewBox="0 0 360 220" accessibilityLabel="A small drawn island with a palm tree">
      {/* Sun by day, moon by night */}
      {moonUp ? (
        <G>
          <Circle cx="272" cy="58" r="24" fill={night ? '#FFF4DD' : '#FFF6DA'} stroke={ink} strokeWidth="2.5" />
          <Circle cx="282" cy="52" r="22" fill={colors.paper} />
          <Path d="M58 40 l3 7 7 1 -6 4 2 7 -6 -4 -6 4 2 -7 -6 -4 7 -1z" fill={starColor} />
          <Path d="M120 22 l2 4 4 1 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -1z" fill={starColor} />
        </G>
      ) : (
        <G>
          <Circle cx="272" cy="58" r="26" fill={palette.mango} stroke={ink} strokeWidth="2.5" />
          <Path
            d="M272 18 v-10 M300 30 l7 -7 M312 58 h10 M244 30 l-7 -7 M232 58 h-10 M300 86 l7 7 M244 86 l-7 7"
            stroke={ink}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </G>
      )}

      {/* Sea: a drawn pool with a wavy shore all round, not a cut-off box */}
      <Path
        d="M6 150 C 40 142, 70 156, 110 148 S 190 140, 230 150 S 310 158, 354 146 C 360 168, 352 188, 334 199 C 282 212, 214 205, 172 211 C 120 217, 62 209, 24 199 C 8 187, 2 168, 6 150 Z"
        fill={night ? colors.wash.sea : palette.seaGlass}
        stroke={ink}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <Path
        d="M24 178 q 12 -7 24 0 t 24 0 M150 192 q 12 -7 24 0 t 24 0 M268 176 q 12 -7 24 0 t 24 0"
        fill="none"
        stroke={night ? colors.primary : palette.lagoonDeep}
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Island */}
      <Ellipse cx="150" cy="150" rx="78" ry="16" fill={night ? '#DDBD7C' : palette.sand} stroke={ink} strokeWidth="2.5" />

      {/* Palm trunk */}
      <Path
        d="M152 146 C 150 122, 156 100, 170 80 C 172 78, 176 80, 175 83 C 163 102, 160 122, 162 146 Z"
        fill="#CB9159"
        stroke={ink}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <Path d="M156 132 l7 -2 M156 118 l8 -2 M160 104 l8 -1 M165 92 l7 0" stroke={ink} strokeWidth="2" strokeLinecap="round" />

      {/* Palm fronds */}
      <G fill={palette.palm} stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
        <Path d="M172 80 C 150 66, 126 70, 112 86 C 130 78, 150 80, 172 82 Z" />
        <Path d="M172 80 C 160 58, 140 50, 122 54 C 142 60, 158 70, 172 82 Z" />
        <Path d="M173 80 C 182 56, 204 48, 224 56 C 204 60, 188 70, 174 82 Z" />
        <Path d="M174 81 C 196 70, 222 76, 236 92 C 216 84, 196 82, 174 83 Z" />
        <Path d="M173 81 C 176 98, 172 112, 162 124 C 168 108, 170 96, 172 82 Z" />
      </G>
      <Circle cx="170" cy="84" r="5" fill="#9A683C" stroke={ink} strokeWidth="2" />
      <Circle cx="178" cy="86" r="5" fill="#9A683C" stroke={ink} strokeWidth="2" />
    </Svg>
  );
}
