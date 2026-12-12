import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { enterItem, glide } from '@/theme';

type RevealProps = {
  children: ReactNode;
  /** Position in the page; later items arrive a beat later. */
  index?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
};

/** Rises into place when it first appears, and glides when things around it change. */
export function Reveal({ children, index = 0, delay = 0, style }: RevealProps) {
  return (
    <Animated.View entering={enterItem(index, delay)} layout={glide} style={style}>
      {children}
    </Animated.View>
  );
}
