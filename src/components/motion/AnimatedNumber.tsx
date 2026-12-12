import { useEffect, useRef, useState } from 'react';

import { useCalmMotion } from '@/theme';

import { Text, type TextProps } from '../Text';

type AnimatedNumberProps = Omit<TextProps, 'children'> & {
  value: number;
  duration?: number;
  delay?: number;
  format?: (value: number) => string;
};

/** Counts up (or down) to `value` with an ease-out, like a tally being added up. */
export function AnimatedNumber({ value, duration = 1000, delay = 0, format = (n) => String(Math.round(n)), ...textProps }: AnimatedNumberProps) {
  const reduceMotion = useCalmMotion();
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (reduceMotion) {
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now + delay;
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (value - from) * eased;
      setDisplay(next);
      fromRef.current = next;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [delay, duration, reduceMotion, value]);

  // With reduced motion, skip the count and show the final number.
  return (
    <Text {...textProps} accessibilityLabel={format(value)}>
      {format(reduceMotion ? value : display)}
    </Text>
  );
}
