/** Tiny vector helpers for the 3D baby rig (plain arrays, so the rig stays fast and testable). */

export type V3 = [number, number, number];

export const v3 = (x: number, y: number, z = 0): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3) => Math.sqrt(dot(a, a));
export const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** a + b·s + c·t: a point placed in a local frame. */
export const at = (a: V3, b: V3, s: number, c?: V3, t = 0): V3 => (c ? add(add(a, mul(b, s)), mul(c, t)) : add(a, mul(b, s)));

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const rad = (deg: number) => (deg * Math.PI) / 180;

/** Piecewise-linear curve through [x, y] keys (x ascending), flat beyond the ends. */
export function curve(keys: readonly (readonly [number, number])[], x: number): number {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [x1, y1] = keys[i];
    if (x <= x1) {
      const [x0, y0] = keys[i - 1];
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return keys[keys.length - 1][1];
}

/** Rotates a direction in the body's side plane (x–y) by an angle in degrees. */
export function turn(dir: V3, deg: number): V3 {
  const a = rad(deg);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [dir[0] * c - dir[1] * s, dir[0] * s + dir[1] * c, dir[2]];
}
