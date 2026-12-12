import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/** The app's mark: a round window onto the island, with a sprout under the sun (same as the app icon). */
export function IslandEmblem({ size = 48 }: { size?: number }) {
  const { colors } = useTheme();
  const ink = colors.ink;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    <Svg width={size} height={size} viewBox="200 200 624 624">
      <Defs>
        <ClipPath id="emblem-window">
          <Circle cx={512} cy={512} r={300} />
        </ClipPath>
      </Defs>
      <G strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={512} cy={512} r={300} fill="#FBF3E4" />
        <G clipPath="url(#emblem-window)">
          <Path d="M180 650 C 300 622, 400 668, 512 646 S 712 620, 850 650 L850 860 L180 860 Z" fill="#7FD3C8" />
          <Path d="M180 650 C 300 622, 400 668, 512 646 S 712 620, 850 650" fill="none" stroke={ink} strokeWidth={22} />
          <Path d="M262 760 q 40 -22 80 0 M600 742 q 40 -22 80 0" fill="none" stroke="#12807C" strokeWidth={20} />
          <Path d="M330 664 C 400 600, 624 600, 694 664 C 612 690, 412 690, 330 664 Z" fill="#F2D49B" stroke={ink} strokeWidth={22} />
        </G>
        <Circle cx={512} cy={512} r={300} fill="none" stroke={ink} strokeWidth={28} />
        <Path d="M512 632 C 506 570, 508 500, 518 440" fill="none" stroke="#4E9A47" strokeWidth={30} />
        <Path d="M514 470 C 462 414, 384 410, 340 446 C 384 492, 462 500, 514 470 Z" fill="#5DAE52" stroke={ink} strokeWidth={24} />
        <Path d="M520 452 C 562 386, 650 374, 706 402 C 664 460, 584 478, 520 452 Z" fill="#5DAE52" stroke={ink} strokeWidth={24} />
        <Circle cx={660} cy={320} r={34} fill="#F6B73C" stroke={ink} strokeWidth={18} />
      </G>
    </Svg>
    </View>
  );
}
