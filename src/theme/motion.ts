import { Platform } from 'react-native';
import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  FadeOutLeft,
  FadeOutRight,
  LinearTransition,
  ReduceMotion,
  ZoomIn,
  useReducedMotion,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

/**
 * BabyByDay's motion language: soft, springy and paper-like. Everything
 * honours the system "reduce motion" setting.
 */
export const springs = {
  /** Presses and toggles: quick and firm. */
  snappy: { damping: 18, stiffness: 340, mass: 0.8, reduceMotion: ReduceMotion.System },
  /** Releases and pops: a little overshoot, like paper springing back. */
  bouncy: { damping: 11, stiffness: 200, mass: 0.9, reduceMotion: ReduceMotion.System },
  /** Things travelling a distance: the sun, a sliding sheet. */
  gentle: { damping: 20, stiffness: 120, mass: 1, reduceMotion: ReduceMotion.System },
  /** Playful wobbles: the Baby tab, a fruit landing in the hand. */
  wobbly: { damping: 7, stiffness: 160, mass: 0.9, reduceMotion: ReduceMotion.System },
} satisfies Record<string, WithSpringConfig>;

export const timings = {
  quick: { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System },
  calm: { duration: 420, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System },
  slow: { duration: 1100, easing: Easing.out(Easing.exp), reduceMotion: ReduceMotion.System },
} satisfies Record<string, WithTimingConfig>;

/** Staggered entrance for the parts of a page: rise into place with a soft bounce. */
export function enterItem(index: number, baseDelay = 0) {
  return FadeInDown.delay(baseDelay + Math.min(index, 12) * 70)
    .springify()
    .damping(16)
    .stiffness(150)
    .reduceMotion(ReduceMotion.System);
}

export function enterFade(delay = 0, duration = 360) {
  return FadeIn.delay(delay).duration(duration).reduceMotion(ReduceMotion.System);
}

export const exitFade = FadeOut.duration(160).reduceMotion(ReduceMotion.System);

/** A pop for small things appearing: a check mark, a chosen day. */
export function enterPop(delay = 0) {
  return ZoomIn.delay(delay).springify().damping(10).stiffness(260).reduceMotion(ReduceMotion.System);
}

/** Setup steps slide in the direction you're travelling. */
export function stepEnter(direction: 1 | -1) {
  return (direction > 0 ? FadeInRight : FadeInLeft).springify().damping(18).stiffness(170).reduceMotion(ReduceMotion.System);
}

export function stepExit(direction: 1 | -1) {
  return (direction > 0 ? FadeOutLeft : FadeOutRight).duration(170).reduceMotion(ReduceMotion.System);
}

/** When something appears or disappears, everything below glides to its new place. */
export const glide = LinearTransition.springify().damping(20).stiffness(170).reduceMotion(ReduceMotion.System);

/**
 * Development only: open the web app with ?motion=off to skip every animation
 * (exactly what reduced-motion users get). Handy for checking layouts in a
 * background tab, where browsers pause animation frames. Remembered for the tab.
 */
export const motionForcedOff = (() => {
  if (!__DEV__ || Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    const param = new URLSearchParams(window.location.search).get('motion');
    if (param) window.sessionStorage.setItem('bbd:motion', param);
    return window.sessionStorage.getItem('bbd:motion') === 'off';
  } catch {
    return false;
  }
})();

/** True when animations should be skipped: the system setting, or ?motion=off in development. */
export function useCalmMotion(): boolean {
  return useReducedMotion() || motionForcedOff;
}
