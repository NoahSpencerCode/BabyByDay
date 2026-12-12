/**
 * Hand-drawn shapes. roughjs turns clean outlines into slightly wobbly ink
 * strokes; a fixed seed per shape keeps them from jittering on every render.
 */
import type { Options } from 'roughjs/bin/core';
import { RoughGenerator } from 'roughjs/bin/generator';

export type SketchPath = { d: string; stroke: string; strokeWidth: number; fill?: string };

const generator = new RoughGenerator();
const cache = new Map<string, SketchPath[]>();
const CACHE_LIMIT = 400;

/** A stable seed (1…2^31-1) from any string, so each box keeps its own wobble. */
export function seedFrom(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 2147483646) + 1;
}

/** A rounded rectangle as an SVG path, inset so thick strokes stay inside the box. */
export function roundedRectPath(width: number, height: number, radius: number, inset: number): string {
  const w = Math.max(0, width - inset * 2);
  const h = Math.max(0, height - inset * 2);
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const x = inset;
  const y = inset;
  return [
    `M${x + r},${y}`,
    `H${x + w - r}`,
    `Q${x + w},${y} ${x + w},${y + r}`,
    `V${y + h - r}`,
    `Q${x + w},${y + h} ${x + w - r},${y + h}`,
    `H${x + r}`,
    `Q${x},${y + h} ${x},${y + h - r}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    'Z',
  ].join(' ');
}

export type SketchOptions = {
  seed: number;
  stroke: string;
  strokeWidth: number;
  fill?: string;
  /** 'solid' paints the fill flat; 'hachure' and friends draw pencil shading. */
  fillStyle?: Options['fillStyle'];
  fillWeight?: number;
  hachureGap?: number;
  hachureAngle?: number;
  roughness?: number;
  bowing?: number;
  /** One stroke instead of roughjs's double pencil line. */
  single?: boolean;
  /** Largest wobble in drawing units (roughjs default 2); small icons need less. */
  maxOffset?: number;
};

function toOptions(o: SketchOptions): Options {
  return {
    seed: o.seed,
    stroke: o.stroke,
    strokeWidth: o.strokeWidth,
    fill: o.fill,
    fillStyle: o.fillStyle ?? 'solid',
    fillWeight: o.fillWeight,
    hachureGap: o.hachureGap,
    hachureAngle: o.hachureAngle,
    roughness: o.roughness ?? 0.9,
    bowing: o.bowing ?? 0.6,
    disableMultiStroke: o.single ?? false,
    maxRandomnessOffset: o.maxOffset ?? 2,
    preserveVertices: true,
  };
}

function remember(key: string, make: () => SketchPath[]): SketchPath[] {
  const hit = cache.get(key);
  if (hit) return hit;
  const value = make();
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, value);
  return value;
}

/** Sketches any SVG path. */
export function sketchPath(path: string, options: SketchOptions): SketchPath[] {
  const key = `${path}|${JSON.stringify(options)}`;
  return remember(key, () => generator.toPaths(generator.path(path, toOptions(options))) as SketchPath[]);
}

/** Sketches a rounded rectangle filling a width × height box. */
export function sketchRoundedRect(
  width: number,
  height: number,
  radius: number,
  options: SketchOptions,
): SketchPath[] {
  const inset = Math.ceil(options.strokeWidth) + 1;
  return sketchPath(roundedRectPath(Math.round(width), Math.round(height), radius, inset), options);
}
