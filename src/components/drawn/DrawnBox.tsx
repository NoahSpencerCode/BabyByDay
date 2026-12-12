import { useState, type ReactNode } from 'react';
import { StyleSheet, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ink as inkWidths, radii, useTheme } from '@/theme';

import { seedFrom, sketchRoundedRect, type SketchOptions } from './sketch';

export type DrawnBoxProps = ViewProps & {
  children?: ReactNode;
  /** A stable name for this box's wobble (defaults to a hash of the colors). */
  seed?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  roughness?: number;
  /** Pencil shading instead of a flat fill. */
  fillStyle?: SketchOptions['fillStyle'];
  hachureGap?: number;
  /** A second outline offset underneath: a drawn drop shadow. */
  shadow?: boolean;
  /** Shadow offset (default 3 right, 4 down). */
  shadowOffset?: { x: number; y: number };
  /**
   * 0 → 1 while pressed: the box sinks onto its shadow, which stays put, like
   * a paper cutout pressed flat. Drive it with usePressSink().
   */
  press?: SharedValue<number>;
  /** A slight tilt in degrees, like a note pinned to a board. */
  rotate?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * A box drawn by hand: a sketchy outline and fill behind any content. It sizes
 * itself to its content (or to the style you give it).
 */
export function DrawnBox({
  children,
  seed,
  fill,
  stroke,
  strokeWidth = inkWidths.line,
  radius = radii.lg,
  roughness = 0.9,
  fillStyle = 'solid',
  hachureGap,
  shadow = false,
  shadowOffset = { x: 3, y: 4 },
  press,
  rotate = 0,
  style,
  onLayout,
  ...rest
}: DrawnBoxProps) {
  const { colors } = useTheme();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const ink = stroke ?? colors.ink;
  const key = seed ?? `${fill}-${ink}-${radius}`;
  const dx = shadowOffset.x;
  const dy = shadowOffset.y;

  const boxStyle = useAnimatedStyle(() => {
    const p = press ? press.get() : 0;
    return { transform: [{ rotate: `${rotate}deg` }, { translateX: dx * p }, { translateY: dy * p }] };
  });
  // The shadow moves the other way, so on screen it never moves at all.
  const shadowStyle = useAnimatedStyle(() => {
    const p = press ? press.get() : 0;
    return { transform: [{ translateX: -dx * p }, { translateY: -dy * p }] };
  });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) =>
      prev && Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1 ? prev : { width, height },
    );
    onLayout?.(event);
  };

  const base = { seed: seedFrom(key), stroke: ink, strokeWidth, roughness, fillStyle, hachureGap } satisfies Partial<SketchOptions>;
  const paths = size ? sketchRoundedRect(size.width, size.height, radius, { ...base, fill }) : [];
  const shadowPaths =
    size && shadow
      ? sketchRoundedRect(size.width, size.height, radius, {
          ...base,
          seed: seedFrom(`${key}-shadow`),
          fill: colors.paperDeep,
          fillStyle: 'solid',
          stroke: colors.paperDeep,
        })
      : [];

  return (
    <Animated.View {...rest} style={[styles.root, style, boxStyle]} onLayout={handleLayout}>
      {size && shadow ? (
        <Animated.View style={[styles.art, shadowStyle]} pointerEvents="none">
          <Svg width={size.width + dx} height={size.height + dy}>
            {shadowPaths.map((p, i) => (
              <Path
                key={i}
                d={p.d}
                transform={`translate(${dx} ${dy})`}
                fill={p.fill && p.fill !== 'none' ? p.fill : 'none'}
                stroke={p.stroke && p.stroke !== 'none' ? p.stroke : 'none'}
                strokeWidth={p.strokeWidth}
              />
            ))}
          </Svg>
        </Animated.View>
      ) : null}
      {size ? (
        <Svg width={size.width} height={size.height} style={styles.art} pointerEvents="none">
          {paths.map((p, i) => (
            <Path
              key={i}
              d={p.d}
              fill={p.fill && p.fill !== 'none' ? p.fill : 'none'}
              stroke={p.stroke && p.stroke !== 'none' ? p.stroke : 'none'}
              strokeWidth={p.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      ) : null}
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Its own layer, so the drawing below (zIndex -1) always sits under the content, whatever the content is.
  root: { zIndex: 0 },
  art: { position: 'absolute', left: 0, top: 0, zIndex: -1 },
});
