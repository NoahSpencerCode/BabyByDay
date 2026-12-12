import { useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '@/theme';

/**
 * Press feedback for drawn things: pressing pushes the shape down onto its
 * pencil shadow; letting go springs it back with a little bounce. Pass
 * `press` to DrawnBox and spread the handlers onto the Pressable.
 */
export function usePressSink() {
  const press = useSharedValue(0);
  return {
    press,
    onPressIn: () => press.set(withSpring(1, springs.snappy)),
    onPressOut: () => press.set(withSpring(0, springs.bouncy)),
  };
}
