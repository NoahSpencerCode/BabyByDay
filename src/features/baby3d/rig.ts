import { add, at, clamp, cross, curve, len, lerp, mul, norm, rad, smooth, sub, turn, v3, type V3 } from './math';

/**
 * The 3D baby's anatomy rig. For any day it builds a list of simple shapes (spheres, rounded
 * cones, ellipsoids, boxes, shells) that the renderer blends into one smooth surface. The shapes'
 * sizes and positions follow sourced tables: Carnegie stages for the embryo (O'Rahilly & Müller),
 * and content/development/appearance.json for the fetus's body proportions.
 *
 * Ages here are days after fertilization (`age`, 0 on the day of conception), the convention of
 * the embryology tables; the app's "day N" is age + 1.
 */

export const MAT = {
  skin: 1,
  cell: 2,
  lining: 4,
  ecto: 5,
  endo: 6,
  meso: 7,
  eye: 8,
  cord: 9,
  tropho: 10,
  yolk: 12,
} as const;

export const SHAPE = { sphere: 0, cone: 1, ellipsoid: 2, box: 3, plane: 4, bound: 5, shell: 6 } as const;
export const FLAG = { mirror: 1, subtract: 2, somites: 4, cut: 8, cells: 16 } as const;

export type Prim = {
  shape: number;
  a: V3;
  r1: number;
  b: V3;
  r2: number;
  mat: number;
  /** Blend radius with what came before (0 = a crisp join). */
  k: number;
  flags: number;
  /** Extra numbers: somite bumps (s0, s1, count, amplitude) or cell bumps (frequency, amplitude). */
  extra: [number, number, number, number];
};

/** A glassy, see-through shell drawn over the scene (the zona pellucida, the amnion). */
export type Glass = { center: V3; radii: V3; thickness: number; /** Only the part above this height. */ above?: number; /** A hole facing this way (hatching). */ hole?: { dir: V3; cos: number } };

export type Era = 'cells' | 'implant' | 'disc' | 'embryo' | 'body';

export type Scene = {
  era: Era;
  age: number;
  prims: Prim[];
  glass: Glass[];
  /** Real size of one scene unit, for the scale bar. */
  mmPerUnit: number;
  /** Index of the heart shape, which beats (-1 when there's no heart to see). */
  heart: number;
  view: { yaw: number; pitch: number };
  /** Rotation limits in degrees (cutaway views stay facing the viewer). */
  limits: { yaw: number; pitchMin: number; pitchMax: number };
};

const P = (shape: number, a: V3, r1: number, b: V3, r2: number, mat: number, k = 0, flags = 0, extra: Prim['extra'] = [0, 0, 0, 0]): Prim => ({
  shape,
  a,
  r1,
  b,
  r2,
  mat,
  k,
  flags,
  extra,
});
const sphere = (c: V3, r: number, mat: number, k = 0, flags = 0) => P(SHAPE.sphere, c, r, v3(0, 0), 0, mat, k, flags);
const cone = (a: V3, b: V3, r1: number, r2: number, mat: number, k = 0, flags = 0) => P(SHAPE.cone, a, r1, b, r2, mat, k, flags);
/** An ellipsoid with radii along its own axes, turned `deg` degrees in the side (x–y) plane. */
const ellipsoid = (c: V3, radii: V3, deg: number, mat: number, k = 0, flags = 0) => P(SHAPE.ellipsoid, c, 0, radii, rad(deg), mat, k, flags);
const box = (c: V3, half: V3, round: number, mat: number, k = 0, flags = 0) => P(SHAPE.box, c, round, half, 0, mat, k, flags);
const shell = (c: V3, r: number, thickness: number, mat: number, k = 0, flags = 0) => P(SHAPE.shell, c, r, v3(0, 0), thickness, mat, k, flags);
/** Cuts away everything on the side `normal` points to (a cutaway section). */
const cutAway = (point: V3, normal: V3) => P(SHAPE.plane, point, 0, norm(normal), 0, 0, 0, FLAG.subtract | FLAG.cut);
const carve = (p: Prim, k: number): Prim => ({ ...p, k, flags: p.flags | FLAG.subtract });

// ---------------------------------------------------------------------------------------------
// Days 0–5: from one cell to a blastocyst, inside the zona pellucida.
// ---------------------------------------------------------------------------------------------

function fibonacciSphere(n: number, radius: number): V3[] {
  const points: V3[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const phi = i * Math.PI * (3 - Math.sqrt(5));
    points.push([Math.cos(phi) * r * radius, y * radius, Math.sin(phi) * r * radius]);
  }
  return points;
}

const TETRA: V3[] = [
  [1, 1, 1],
  [-1, -1, 1],
  [-1, 1, -1],
  [1, -1, -1],
];

function cells(age: number): Omit<Scene, 'era' | 'age'> {
  const prims: Prim[] = [];
  const glass: Glass[] = [];
  let heart = -1;
  if (age <= 4) {
    // One cell, then 2, 4 and 8 blastomeres, then a compacted morula (about 16 cells).
    const layouts: Record<number, { at: V3[]; r: number; k: number }> = {
      0: { at: [v3(0, 0)], r: 0.74, k: 0 },
      1: { at: [v3(-0.31, 0.04, 0.05), v3(0.31, -0.04, -0.05)], r: 0.52, k: 0.02 },
      2: { at: TETRA.map((p) => mul(p, 0.4 / Math.sqrt(3))), r: 0.42, k: 0.02 },
      3: { at: TETRA.flatMap((p) => [mul(p, 0.27), mul([-p[0], -p[1], -p[2]] as V3, 0.27)]).map((p, i) => add(p, [0, 0, i % 2 ? 0.02 : -0.02])), r: 0.335, k: 0.03 },
      4: { at: fibonacciSphere(16, 0.47), r: 0.29, k: 0.13 },
    };
    const layout = layouts[Math.round(age)];
    for (const p of layout.at) prims.push(sphere(p, layout.r, MAT.cell, layout.k));
    // Polar bodies in the gap under the zona (until the morula).
    if (age < 4) {
      prims.push(sphere(v3(0.16, 0.79, 0.14), 0.085, MAT.cell));
      if (age < 2) prims.push(sphere(v3(-0.12, 0.8, 0.2), 0.065, MAT.cell));
    }
    glass.push({ center: v3(0, 0), radii: v3(1, 1, 1), thickness: 0.14 });
    return { prims, glass, heart, mmPerUnit: 0.075, view: { yaw: -15, pitch: 12 }, limits: { yaw: 180, pitchMin: -80, pitchMax: 80 } };
  }
  // Day 5: an expanded blastocyst, thinning its zona and starting to hatch through a crack.
  prims.push(shell(v3(0, 0.02), 0.86, 0.06, MAT.cell, 0, FLAG.cells));
  prims[prims.length - 1].extra = [9, 0.018, 0, 0];
  prims.push(ellipsoid(v3(0, 0.52), v3(0.42, 0.3, 0.42), 0, MAT.cell, 0.06));
  prims.push(sphere(v3(0, -0.98), 0.28, MAT.cell, 0.16));
  prims.push(cutAway(v3(0, 0, 0), v3(0, 0, 1)));
  glass.push({ center: v3(0, 0), radii: v3(1, 1, 1), thickness: 0.07, hole: { dir: v3(0, -1), cos: 0.94 } });
  heart = -1;
  return { prims, glass, heart, mmPerUnit: 0.09, view: { yaw: -20, pitch: 15 }, limits: { yaw: 75, pitchMin: -30, pitchMax: 70 } };
}

// ---------------------------------------------------------------------------------------------
// Days 6–11: the blastocyst attaches to the lining of the uterus and sinks in (a cutaway).
// ---------------------------------------------------------------------------------------------

function implant(age: number): Omit<Scene, 'era' | 'age'> {
  const prims: Prim[] = [];
  const R = lerp(0.4, 0.5, clamp((age - 6) / 5));
  const sink = curve([[6, 0.04], [7, 0.35], [8, 0.68], [9, 0.95], [11, 1.12]], age);
  const c = v3(0, R - sink * 2 * R);
  // The lining: a block with glands (pits), hollowed where the conceptus sits.
  prims.push(box(v3(0, -0.72), v3(1.45, 0.72, 1.0), 0.08, MAT.lining));
  for (const x of [-0.95, 0.7, 1.15]) prims.push(carve(cone(v3(x, -0.06), v3(x * 1.05, -0.55), 0.035, 0.028, MAT.lining), 0.025));
  if (sink > 0.1) prims.push(carve(sphere(c, R + 0.03, MAT.lining), 0.04));
  // Trophoblast invading the lining (from day 7), with spaces (lacunae) from day 8.
  const invade = smooth(6.5, 9, age);
  if (invade > 0) {
    prims.push(ellipsoid(add(c, v3(0, -0.22 * R)), v3(R * (1 + 0.32 * invade), R * (0.82 + 0.2 * invade), R * (1 + 0.32 * invade)), 0, MAT.tropho, 0.05, FLAG.cells));
    prims[prims.length - 1].extra = [7, 0.035, 0, 0];
    if (age >= 8) for (const p of [v3(-0.75, -0.35), v3(0.72, -0.4), v3(-0.35, -0.95), v3(0.42, -0.9)]) prims.push(carve(sphere(add(c, mul(p, R)), 0.12 * R, MAT.tropho), 0.03));
  }
  // The blastocyst wall, its cavity, and the inner cell mass becoming a two-layered disc.
  prims.push(shell(c, R, 0.08 * R, MAT.cell, 0.02, FLAG.cells));
  prims[prims.length - 1].extra = [10, 0.012, 0, 0];
  if (age < 7) {
    prims.push(ellipsoid(add(c, v3(0, -0.55 * R)), v3(0.42 * R, 0.26 * R, 0.42 * R), 0, MAT.cell, 0.05));
  } else {
    prims.push(ellipsoid(add(c, v3(0, -0.5 * R)), v3(0.46 * R, 0.075 * R, 0.46 * R), 0, MAT.ecto));
    prims.push(ellipsoid(add(c, v3(0, -0.39 * R)), v3(0.44 * R, 0.05 * R, 0.44 * R), 0, MAT.endo));
  }
  // Once it's buried, the surface closes over it with a small plug.
  if (sink > 0.98) prims.push(ellipsoid(v3(0, 0.0), v3(0.24, 0.07, 0.24), 0, MAT.lining, 0.06));
  prims.push(cutAway(v3(0, 0, 0), v3(0, 0, 1)));
  const diameterMm = curve([[6, 0.2], [8, 0.3], [11, 0.45]], age);
  return { prims, glass: [], heart: -1, mmPerUnit: diameterMm / (2 * R), view: { yaw: -18, pitch: 14 }, limits: { yaw: 70, pitchMin: -10, pitchMax: 65 } };
}

// ---------------------------------------------------------------------------------------------
// Days 12–19: the embryonic disc between the amnion and the yolk sac.
// ---------------------------------------------------------------------------------------------

function disc(age: number): Omit<Scene, 'era' | 'age'> {
  const prims: Prim[] = [];
  const L = 1.3;
  const aspect = curve([[12, 1], [14, 0.85], [16, 0.7], [19, 0.52]], age);
  const W = L * aspect;
  const top = 0.035 * L;
  // The yolk sac below (cut open to show it's hollow), then the uncut disc on top of it.
  const yolkR = curve([[12, 0.3], [19, 0.36]], age) * L;
  prims.push(shell(v3(0.03 * L, -yolkR - 0.09 * L), yolkR, 0.03 * L, MAT.yolk, 0, FLAG.cells));
  prims[prims.length - 1].extra = [6, 0.01, 0, 0];
  prims.push(cutAway(v3(0, 0, 0), v3(0, 0, 1)));
  const layers = age >= 14.5 ? 3 : 2;
  const slab = (y: number, h: number, mat: number) => {
    prims.push(ellipsoid(v3(-0.16 * L, y), v3(0.36 * L, h, 0.5 * W), 0, mat, 0));
    prims.push(ellipsoid(v3(0.2 * L, y), v3(0.32 * L, h * 0.95, 0.36 * W), 0, mat, 0.08 * L));
  };
  slab(-0.055 * L, 0.022 * L, MAT.endo);
  if (layers === 3) slab(-0.025 * L, 0.024 * L, MAT.meso);
  slab(0.005 * L, 0.03 * L, MAT.ecto);
  // The primitive streak and node (from about day 14), the neural plate (from day 17), and the
  // neural folds with the first somites (days 18–19).
  if (age >= 14) {
    const node = v3(0.0, top);
    prims.push(sphere(node, 0.034 * L, MAT.ecto, 0.02));
    prims.push(carve(cone(add(node, v3(0.05 * L, 0)), v3(0.44 * L, top), 0.02 * L, 0.016 * L, MAT.ecto), 0.012 * L));
  }
  if (age >= 16) prims.push(ellipsoid(v3(-0.2 * L, top), v3(0.3 * L, 0.025 * L, 0.2 * W), 0, MAT.ecto, 0.03 * L));
  if (age >= 17.5) {
    prims.push(cone(v3(-0.45 * L, top + 0.012 * L, 0.06 * L), v3(-0.02 * L, top + 0.008 * L, 0.035 * L), 0.03 * L, 0.02 * L, MAT.ecto, 0.02 * L, FLAG.mirror));
    prims.push(carve(cone(v3(-0.47 * L, top + 0.02 * L), v3(-0.02 * L, top + 0.01 * L), 0.028 * L, 0.018 * L, MAT.ecto), 0.012 * L));
    const pairs = Math.round(curve([[18, 1], [19, 3]], age));
    for (let i = 0; i < pairs; i++) prims.push(sphere(v3((0.04 + 0.055 * i) * L, top, 0.1 * L), 0.026 * L, MAT.ecto, 0.02 * L, FLAG.mirror));
  }
  // The connecting stalk, which will become the cord.
  prims.push(cone(v3(0.44 * L, -0.02 * L), v3(0.66 * L, 0.34 * L, -0.04 * L), 0.045 * L, 0.06 * L, MAT.meso, 0.04 * L));
  const glass: Glass[] = [{ center: v3(0, top), radii: v3(0.62 * L, 0.4 * L, 0.58 * W), thickness: 0.04 * L, above: top }];
  const lengthMm = curve([[12, 0.2], [13, 0.25], [14, 0.4], [15, 0.5], [16, 0.7], [17, 1.0], [18, 1.3], [19, 1.6]], age);
  return { prims, glass, heart: -1, mmPerUnit: lengthMm / L, view: { yaw: -28, pitch: 38 }, limits: { yaw: 85, pitchMin: 5, pitchMax: 80 } };
}

// ---------------------------------------------------------------------------------------------
// Days 20–41: the curled embryo (Carnegie stages 9–17).
// ---------------------------------------------------------------------------------------------

type Spine = { pos: V3[]; dir: V3[]; s: number[] };

/**
 * The body axis in the side (x–y) plane, from the tip of the forebrain (s = 0) to the tip of the
 * tail (s = 1). It bends at the head (cephalic flexure) and curls the body into a C, more or less
 * by age; the back (dorsal side) is on the outside of the curl.
 */
function spineCurve(age: number): Spine {
  const flexure = curve([[20, 15], [23, 40], [25, 62], [27, 78], [41, 82]], age);
  const curl = curve([[20, 25], [21, 50], [23, 115], [25, 185], [27, 225], [31, 232], [35, 222], [39, 205], [41, 195]], age);
  const steps = 160;
  const density = (s: number) => 1 + 1.3 * Math.exp(-(((s - 0.3) / 0.08) ** 2)) + 1.1 * Math.exp(-(((s - 0.9) / 0.06) ** 2));
  let bodyTotal = 0;
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) / steps;
    if (s > 0.2) bodyTotal += density(s);
  }
  let heading = flexure;
  let pos = v3(0, 0);
  const all: { pos: V3; dir: V3 }[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const dir: V3 = [Math.cos(rad(heading)), Math.sin(rad(heading)), 0];
    all.push({ pos, dir });
    pos = add(pos, mul(dir, 1 / steps));
    heading -= s < 0.2 ? flexure / (0.2 * steps) : (curl * density(s)) / bodyTotal;
  }
  const n = 13;
  const result: Spine = { pos: [], dir: [], s: [] };
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const j = Math.round(s * steps);
    result.pos.push(all[j].pos);
    result.dir.push(all[j].dir);
    result.s.push(s);
  }
  return result;
}

function sampleSpine(spine: Spine, s: number): { pos: V3; dir: V3; dorsal: V3; ventral: V3 } {
  const f = clamp(s) * (spine.pos.length - 1);
  const i = Math.min(spine.pos.length - 2, Math.floor(f));
  const t = f - i;
  const pos = add(mul(spine.pos[i], 1 - t), mul(spine.pos[i + 1], t));
  const dir = norm(add(mul(spine.dir[i], 1 - t), mul(spine.dir[i + 1], t)));
  const dorsal = v3(-dir[1], dir[0]);
  return { pos, dir, dorsal, ventral: mul(dorsal, -1) };
}

const Z: V3 = [0, 0, 1];

function embryo(age: number): Omit<Scene, 'era' | 'age'> {
  const prims: Prim[] = [];
  const spine = spineCurve(age);
  const thick = curve([[20, 0.72], [23, 0.85], [27, 1], [34, 1.15], [41, 1.25]], age);
  const radius = (s: number) => thick * 0.78 * curve([[0, 0.07], [0.18, 0.068], [0.3, 0.072], [0.45, 0.082], [0.6, 0.078], [0.78, 0.064], [0.9, 0.04], [1, 0.012]], s);
  const somites = curve([[19, 2], [20, 5], [21, 9], [22, 13], [23, 17], [24, 21], [25, 25], [26, 29], [27, 32], [29, 36], [31, 40], [34, 42], [41, 44]], age);
  const somiteAmp = curve([[20, 0.2], [27, 0.2], [32, 0.15], [37, 0.06], [41, 0.03]], age);

  // Brain: forebrain, midbrain, hindbrain, and (from about day 33) the bulging cerebral hemispheres.
  const fore = sampleSpine(spine, 0.035);
  const mid = sampleSpine(spine, 0.12);
  const hind = sampleSpine(spine, 0.21);
  const rf = curve([[20, 0.075], [23, 0.09], [27, 0.11], [31, 0.125], [35, 0.14], [41, 0.155]], age);
  const rm = curve([[20, 0.068], [27, 0.095], [35, 0.105], [41, 0.11]], age);
  const rh = curve([[20, 0.062], [27, 0.08], [41, 0.085]], age);
  const angle = (d: V3) => (Math.atan2(d[1], d[0]) * 180) / Math.PI;
  prims.push(sphere(fore.pos, rf, MAT.skin));
  prims.push(sphere(mid.pos, rm, MAT.skin, 0.05));
  prims.push(ellipsoid(hind.pos, v3(rh * 1.25, rh, rh * 0.92), angle(hind.dir), MAT.skin, 0.05));
  if (age >= 32) {
    const hemi = smooth(32, 41, age);
    prims.push(sphere(at(fore.pos, fore.dorsal, rf * 0.25, fore.dir, -rf * 0.2), rf * (0.7 + 0.2 * hemi), MAT.skin, 0.06, FLAG.mirror));
  }

  // Body tube along the spine, with paired somite bumps on the back.
  for (let i = 1; i < spine.pos.length - 1; i++) {
    const s0 = spine.s[i];
    const s1 = spine.s[i + 1];
    if (s1 < 0.16) continue;
    prims.push(cone(spine.pos[i], spine.pos[i + 1], radius(s0), radius(s1), MAT.skin, 0.05, somiteAmp > 0 ? FLAG.somites : 0));
    prims[prims.length - 1].extra = [s0, s1, somites, somiteAmp];
  }

  // Pharyngeal arches: ridges on the side of the neck below the head (1 to 4, by age).
  const arches = Math.round(curve([[20, 0], [21, 1], [23, 2], [25, 3], [27, 4], [35, 4], [37, 3], [41, 2]], age));
  for (let j = 0; j < arches; j++) {
    const a = sampleSpine(spine, 0.255 + 0.034 * j);
    const r = radius(0.255 + 0.034 * j);
    const size = 0.07 - 0.012 * j + (j === 0 ? 0.012 * smooth(28, 38, age) : 0);
    const top = add(at(a.pos, a.ventral, r * 0.15), mul(Z, r * 0.82));
    const bottom = add(at(a.pos, a.ventral, r * 0.35 + size * thick), mul(Z, r * 0.45));
    prims.push(cone(top, bottom, 0.02 * thick, 0.016 * thick, MAT.skin, 0.006, FLAG.mirror));
  }

  // Heart (beating from about day 21) and, from about day 27, the liver.
  let heart = -1;
  const rHeart = curve([[20, 0.03], [21, 0.055], [25, 0.085], [29, 0.1], [35, 0.095], [41, 0.085]], age) * thick;
  const h = sampleSpine(spine, 0.37);
  heart = prims.length;
  prims.push(sphere(at(h.pos, h.ventral, radius(0.37) + rHeart * 0.45), rHeart, MAT.skin, 0.02));
  const rLiver = curve([[26, 0], [27, 0.045], [31, 0.07], [35, 0.09], [41, 0.1]], age) * thick;
  if (rLiver > 0) {
    const l = sampleSpine(spine, 0.5);
    prims.push(ellipsoid(at(l.pos, l.ventral, radius(0.5) + rLiver * 0.3), v3(rLiver * 1.15, rLiver, rLiver * 0.95), angle(l.dir), MAT.skin, 0.025));
  }

  // The eye: a bulge (optic vesicle), then a pit, then a dark pigmented eye (from about day 36).
  const eyeAt = add(at(fore.pos, fore.ventral, rf * 0.25, fore.dir, rf * 0.15), mul(Z, rf * 0.8));
  if (age >= 25 && age < 36) prims.push(sphere(eyeAt, rf * 0.3, MAT.skin, 0.03, FLAG.mirror));
  if (age >= 31 && age < 36) prims.push(carve(sphere(add(eyeAt, mul(Z, rf * 0.28)), rf * 0.12, MAT.skin), 0.01));
  if (age >= 36) prims.push(sphere(add(eyeAt, mul(Z, -rf * 0.08)), rf * 0.32, MAT.eye, 0, FLAG.mirror));
  // Nasal pits (from about day 32).
  if (age >= 32) prims.push(carve(sphere(add(at(fore.pos, fore.ventral, rf * 0.72, fore.dir, -rf * 0.45), mul(Z, rf * 0.35)), rf * 0.13, MAT.skin, 0, FLAG.mirror), 0.01));

  // Limb buds: arms from about day 25, legs about two and a half days later.
  const limb = (s: number, delay: number, fan: number) => {
    const g = curve([[24.5, 0], [25.5, 0.15], [28, 0.35], [31, 0.55], [34, 0.75], [37, 0.88], [41, 1]], age - delay);
    if (g <= 0) return;
    const base = sampleSpine(spine, s);
    const rb = radius(s);
    const root = add(base.pos, mul(Z, rb * 0.85));
    const dir = norm(add(add(mul(base.dir, 0.6), mul(base.ventral, 0.45)), mul(Z, 0.55)));
    const length = g * 0.24 * thick;
    const tip = at(root, dir, length * 0.7 + 0.01);
    prims.push(cone(root, tip, 0.042 * thick * (0.6 + 0.4 * g), 0.032 * thick, MAT.skin, 0.022, FLAG.mirror));
    if (g > 0.6) {
      // The hand or foot plate: a flat paddle, with finger or toe rays from about day 38.
      const plate = at(tip, dir, length * 0.14);
      prims.push(ellipsoid(plate, v3(length * 0.26, 0.05 * thick, 0.014 * thick), angle(dir) + 90, MAT.skin, 0.025, FLAG.mirror));
      if (g > 0.9) {
        for (let r = -2; r <= 2; r++) {
          const rayDir = turn(dir, r * fan);
          prims.push(cone(plate, at(plate, rayDir, length * 0.24), 0.008 * thick, 0.008 * thick, MAT.skin, 0.01, FLAG.mirror));
        }
      }
    }
  };
  limb(0.41, 0, 14);
  limb(0.79, 2.5, 12);

  // The cord (and, until about day 26, the big yolk sac hanging from the belly).
  const c = sampleSpine(spine, 0.62);
  const cordRoot = at(c.pos, c.ventral, radius(0.62) * 0.9);
  if (age < 26.5) {
    const yolkR = curve([[20, 0.24], [23, 0.2], [26, 0.15]], age);
    const yolkAt = add(at(cordRoot, c.ventral, yolkR * 0.85 + 0.05), mul(Z, -yolkR * 0.7));
    prims.push(cone(cordRoot, yolkAt, 0.06 * thick, 0.05, MAT.yolk, 0.03));
    prims.push(sphere(yolkAt, yolkR, MAT.yolk, 0.03));
  } else {
    const cordDir = norm(add(mul(c.ventral, 0.6), mul(Z, -0.8)));
    prims.push(cone(cordRoot, at(cordRoot, cordDir, 0.3), 0.04 * thick, 0.036 * thick, MAT.cord, 0.03));
  }

  // The open neural groove along the back, closing from the middle outwards (days 20–26).
  const cranialOpen = curve([[20, 0.32], [21, 0.25], [22, 0.15], [23, 0.06], [24, 0]], age);
  const caudalOpen = curve([[20, 0.6], [21, 0.62], [23, 0.75], [25, 0.92], [26, 1]], age);
  const outer = (s: number) => Math.max(radius(s), s < 0.08 ? rf : s < 0.16 ? rm : s < 0.26 ? rh : 0);
  const groove = (s0: number, s1: number) => {
    for (let s = s0; s < s1 - 0.01; s += 0.06) {
      const e = Math.min(s1, s + 0.06);
      const a = sampleSpine(spine, s);
      const b = sampleSpine(spine, e);
      prims.push(carve(cone(at(a.pos, a.dorsal, outer(s)), at(b.pos, b.dorsal, outer(e)), 0.024 * thick, 0.024 * thick, MAT.skin), 0.012));
    }
  };
  if (cranialOpen > 0.02) groove(0.01, cranialOpen);
  if (caudalOpen < 0.98) groove(caudalOpen, 0.97);

  const crlMm = Math.exp(curve([[20, Math.log(2)], [27, Math.log(5.1)], [34, Math.log(9.8)], [41, Math.log(16)]], age));
  return { prims, glass: [], heart, mmPerUnit: crlMm / extent(prims), view: { yaw: 0, pitch: 4 }, limits: { yaw: 180, pitchMin: -80, pitchMax: 80 } };
}

// ---------------------------------------------------------------------------------------------
// Days 42–280: the late embryo and the fetus, built from a posed skeleton.
// ---------------------------------------------------------------------------------------------

/**
 * Body proportions by age (days after fertilization), from content/development/appearance.json:
 * crown–rump length and head, trunk and limb-segment lengths, all in mm. Before day 49 the limb
 * segments aren't measured; they're estimated from the hand and foot plates.
 */
export const PROPORTIONS: readonly (readonly number[])[] = [
  // age, crl, headL, headD, trunk, upperArm, forearm, hand, thigh, shin, foot
  [42, 16, 7.4, 9.6, 6.7, 1.7, 1.6, 2.4, 1.5, 1.4, 1.8],
  [49, 24, 10.3, 12.5, 7.7, 3.2, 3.1, 1.9, 2.7, 2.5, 3.3],
  [56, 33, 14.5, 15.9, 11.5, 5.9, 5.2, 2.9, 6.2, 5.9, 4.8],
  [63, 44, 18.4, 20.1, 14.5, 8.7, 6.2, 4.1, 9.2, 7.3, 6.0],
  [70, 56, 22.5, 24.5, 17.8, 11.5, 8.5, 6.3, 12.7, 11.0, 8.9],
  [77, 70, 27.4, 29.2, 21.3, 14.8, 11.3, 8.8, 16.7, 15.2, 11.7],
  [84, 87, 33.2, 33.8, 25.7, 18.8, 14.7, 11.9, 21.6, 20.3, 14.6],
  [98, 116, 43.2, 42.8, 32.8, 25.6, 20.4, 17.2, 30.0, 29.1, 20.6],
  [112, 142, 52.1, 51.9, 40.0, 31.7, 25.5, 21.9, 37.4, 37.0, 26.6],
  [126, 164, 59.7, 60.7, 47.0, 36.8, 29.8, 25.9, 43.8, 43.7, 32.6],
  [154, 208, 74.8, 77.3, 60.9, 47.2, 38.5, 33.9, 56.4, 57.0, 44.4],
  [182, 247, 88.2, 91.8, 74.3, 56.3, 46.2, 41.0, 67.7, 68.8, 55.3],
  [210, 282, 100.3, 103.5, 87.2, 64.6, 53.1, 47.4, 77.7, 79.4, 65.1],
  [238, 317, 112.3, 111.6, 99.6, 72.8, 60.0, 53.7, 87.8, 90.0, 73.3],
  [266, 345, 121.9, 115.8, 111.3, 79.3, 65.5, 58.8, 95.9, 98.5, 79.6],
  [280, 351, 124.0, 118.5, 113.6, 80.8, 66.7, 59.9, 97.6, 100.3, 81.9],
];

export function proportions(age: number) {
  const rows = PROPORTIONS;
  let i = 0;
  while (i < rows.length - 2 && age > rows[i + 1][0]) i++;
  const t = clamp((age - rows[i][0]) / (rows[i + 1][0] - rows[i][0]));
  const v = rows[i].map((x, j) => lerp(x, rows[i + 1][j], t));
  const [, crl, headL, headD, trunk, upperArm, forearm, hand, thigh, shin, foot] = v;
  return { crl, headL, headD, trunk, upperArm, forearm, hand, thigh, shin, foot };
}

function body(age: number): Omit<Scene, 'era' | 'age'> {
  const prims: Prim[] = [];
  const m = proportions(age);
  const n = (mm: number) => mm / m.crl;
  const hL = n(m.headL);
  const hD = n(m.headD);
  const td = n(m.trunk);
  const fat = smooth(150, 266, age);
  const embryonic = 1 - smooth(48, 63, age);

  // Head, tilted forward (chin toward the chest), and the face on its front.
  const tilt = curve([[42, 52], [56, 44], [70, 36], [120, 30], [280, 28]], age);
  const t = rad(tilt);
  const fwd: V3 = [-Math.cos(t), -Math.sin(t), 0];
  const up: V3 = [-Math.sin(t), Math.cos(t), 0];
  const H = v3(-0.03 - 0.08 * embryonic, 1 - 0.46 * hD - 0.04 * embryonic);
  const head: V3 = [hL * 0.5, hD * 0.46, hL * 0.41];
  /** A point on the head's surface in face directions (forward, up, side), pushed in by `inset`. */
  const onHead = (f: number, u: number, s: number, inset = 0): V3 => {
    const local = norm([f, u, s]);
    const scale = 1 / Math.sqrt((local[0] / head[0]) ** 2 + (local[1] / head[1]) ** 2 + (local[2] / head[2]) ** 2);
    const d = scale - inset;
    return add(add(at(H, fwd, local[0] * d, up, local[1] * d), mul(Z, local[2] * d)), v3(0, 0));
  };
  prims.push(ellipsoid(H, head, tilt, MAT.skin));
  prims.push(ellipsoid(at(H, fwd, hL * 0.17, up, -hD * 0.28), v3(hL * 0.31, hD * 0.23, hL * 0.31), tilt, MAT.skin, 0.06 * hL));
  const cheeks = lerp(0.11, 0.16, fat) * hL;
  if (age > 60) prims.push(sphere(add(at(H, fwd, hL * 0.25, up, -hD * 0.2), mul(Z, hL * 0.2)), cheeks, MAT.skin, 0.05 * hL, FLAG.mirror));
  const face = smooth(46, 70, age);
  prims.push(sphere(onHead(0.92, -0.32, 0, hL * 0.03), hL * (0.035 + 0.025 * face), MAT.skin, 0.03 * hL));
  prims.push(sphere(onHead(0.78, -0.62, 0, hL * 0.03), hL * (0.04 + 0.025 * face), MAT.skin, 0.03 * hL));
  prims.push(sphere(onHead(0.62, -0.8, 0, hL * 0.035), hL * 0.055, MAT.skin, 0.035 * hL));
  prims.push(carve(ellipsoid(onHead(0.75, -0.69, 0, -hL * 0.01), v3(hL * 0.035, hL * 0.006, hL * 0.075), tilt, MAT.skin), 0.008 * hL));

  // Eyes: dark and on the sides at first, closed under fused eyelids from about day 56, and
  // moving round to the front.
  const eyeSide = curve([[42, 0.62], [56, 0.5], [84, 0.38], [140, 0.33]], age);
  const eyeFwd = 1 - eyeSide;
  const lids = smooth(50, 57, age);
  const eye = onHead(eyeFwd, 0.02, eyeSide, hL * 0.05);
  if (lids < 1) prims.push(sphere(eye, hL * 0.075 * (1 - 0.5 * lids), MAT.eye, 0, FLAG.mirror));
  if (lids > 0) {
    prims.push(sphere(onHead(eyeFwd, 0.02, eyeSide, hL * 0.035), hL * 0.07 * lids, MAT.skin, 0.02 * hL, FLAG.mirror));
    if (lids > 0.9) prims.push(carve(ellipsoid(onHead(eyeFwd, 0.0, eyeSide, -hL * 0.035), v3(hL * 0.07, hL * 0.006, hL * 0.09), tilt, MAT.skin, 0, FLAG.mirror), 0.006 * hL));
  }
  // Ears: low on the neck at first, rising to eye level.
  const earUp = curve([[42, -0.78], [56, -0.6], [84, -0.4], [126, -0.15], [280, -0.08]], age);
  const ear = onHead(-0.12, earUp, 1, -hL * 0.005);
  const earSize = lerp(0.6, 1, smooth(46, 84, age));
  prims.push(ellipsoid(ear, v3(hL * 0.06 * earSize, hL * 0.1 * earSize, hL * 0.028), tilt - 10, MAT.skin, 0.012 * hL, FLAG.mirror));
  prims.push(carve(ellipsoid(add(ear, mul(Z, hL * 0.03)), v3(hL * 0.035 * earSize, hL * 0.065 * earSize, hL * 0.022), tilt - 10, MAT.skin, 0, FLAG.mirror), 0.008 * hL));

  // Neck and trunk: chest, belly and bottom, curled forward, with the heart and liver bulge
  // of the late embryo.
  const yS = 1 - hD * 0.92;
  const T = yS;
  const curl = curve([[42, 1], [56, 0.8], [84, 0.62], [280, 0.55]], age);
  const chest = v3(0.035 * curl + 0.01, yS - 0.3 * T);
  const belly = v3(-0.015 - 0.02 * embryonic, yS - 0.64 * T);
  const bottom = v3(0.05 + 0.03 * curl - 0.16 * embryonic, 0.14 * T + 0.12 * embryonic);
  const grow = 1 + 0.08 * fat;
  prims.push(cone(at(H, up, -hD * 0.25, fwd, -hL * 0.12), at(chest, v3(0, 1), T * 0.22), hL * 0.24, td * 0.4, MAT.skin, 0.06 * hL));
  prims.push(ellipsoid(chest, v3(td * 0.47 * grow, T * 0.34, td * 0.45 * grow), -6 * curl, MAT.skin, 0.06));
  prims.push(ellipsoid(belly, v3(td * (0.52 + 0.1 * embryonic) * grow, T * 0.3, td * 0.48 * grow), 0, MAT.skin, 0.08));
  prims.push(ellipsoid(bottom, v3(td * 0.44 * grow, T * 0.18, td * 0.46 * grow), 10 * curl, MAT.skin, 0.08));
  if (embryonic > 0) {
    prims.push(sphere(v3(belly[0] - td * 0.32, yS - 0.44 * T), td * 0.36 * embryonic, MAT.skin, 0.08));
    prims.push(cone(at(bottom, v3(1, -0.2), td * 0.42), at(bottom, v3(1.15, -0.75), td * 0.62), 0.03 * embryonic, 0.012 * embryonic, MAT.skin, 0.03));
  }

  // Limbs. Early on they point down and forward with no elbows or knees; from about day 44 the
  // elbows bend and the hands come up to the face, and the legs fold up against the belly.
  const bend = smooth(44, 54, age);
  const blend = (a: V3, b: V3) => norm(add(mul(a, 1 - bend), mul(b, bend)));
  const limbR = 1 + 0.16 * fat;
  const shoulder = v3(chest[0] - 0.01, yS - 0.06, td * 0.42);
  const upperArmDir = blend(norm(v3(-0.75, -0.62, 0.2)), norm(v3(-0.22, -0.96, 0.14)));
  const elbow = at(shoulder, upperArmDir, n(m.upperArm));
  const forearmDir = blend(norm(v3(-0.8, -0.5, 0.1)), norm(v3(-0.88, 0.4, -0.25)));
  const wrist = at(elbow, forearmDir, n(m.forearm));
  const handDir = blend(forearmDir, norm(v3(-0.5, 0.82, -0.28)));
  prims.push(cone(shoulder, elbow, n(m.upperArm) * 0.33 * limbR, n(m.upperArm) * 0.26 * limbR, MAT.skin, 0.035, FLAG.mirror));
  prims.push(cone(elbow, wrist, n(m.forearm) * 0.28 * limbR, n(m.forearm) * 0.22 * limbR, MAT.skin, 0.02, FLAG.mirror));
  digits(prims, wrist, handDir, n(m.hand), age, 0, 4);

  const hip = v3(bottom[0] - 0.02, 0.2 * T, td * 0.36);
  const thighDir = blend(norm(v3(-0.8, 0.2, 0.3)), norm(v3(-0.92, 0.32, 0.14)));
  const knee = at(hip, thighDir, n(m.thigh));
  const shinDir = blend(norm(v3(-0.55, -0.3, 0.05)), norm(v3(0.42, -0.88, -0.2)));
  const ankle = at(knee, shinDir, n(m.shin));
  const footDir = blend(norm(v3(-0.55, -0.6, 0.15)), norm(v3(-0.62, -0.22, -0.72)));
  prims.push(cone(hip, knee, n(m.thigh) * 0.36 * limbR, n(m.thigh) * 0.27 * limbR, MAT.skin, 0.05, FLAG.mirror));
  prims.push(cone(knee, ankle, n(m.shin) * 0.27 * limbR, n(m.shin) * 0.2 * limbR, MAT.skin, 0.02, FLAG.mirror));
  digits(prims, ankle, footDir, n(m.foot), age, 3, 5);

  // The cord, with a loop of gut in its base until about day 70.
  const cordR = curve([[42, 0.045], [70, 0.034], [140, 0.03], [280, 0.028]], age);
  const c0 = v3(belly[0] - td * 0.5, belly[1] - 0.04);
  const c1 = add(c0, v3(-0.09, -0.05, -0.05));
  const c2 = add(c1, v3(0.0, -0.1, -0.3));
  prims.push(cone(c0, c1, cordR, cordR, MAT.cord, 0.03));
  prims.push(cone(c1, c2, cordR, cordR * 0.95, MAT.cord, 0.02));
  const hernia = curve([[40, 0.05], [56, 0.075], [66, 0.05], [70, 0]], age);
  if (hernia > 0) prims.push(sphere(add(c0, v3(-0.035, 0, 0.02)), hernia, MAT.cord, 0.03));

  return { prims, glass: [], heart: -1, mmPerUnit: m.crl / extent(prims), view: { yaw: -38, pitch: 6 }, limits: { yaw: 180, pitchMin: -80, pitchMax: 80 } };
}

/**
 * A hand or foot: a palm (or sole) with fingers (or toes) that start as rays in a paddle, become
 * notched, then separate (fingers from about day 52, toes a few days later), and curl.
 */
function digits(prims: Prim[], wrist: V3, dir: V3, length: number, age: number, delay: number, curlDeg: number) {
  const a = age - delay;
  const free = smooth(46, 53, a);
  const side = norm(cross(dir, Z));
  const palmNormal = norm(cross(side, dir));
  const palm = at(wrist, dir, length * 0.32);
  const isFoot = delay > 0;
  prims.push(cone(wrist, palm, length * 0.2, length * (isFoot ? 0.2 : 0.22), MAT.skin, 0.02 * length, FLAG.mirror));
  const curl = rad(curlDeg * 16 * smooth(54, 84, a));
  const count = isFoot ? 5 : 4;
  const web = lerp(0.18, 0.03, free) * length;
  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) / 2) / ((count - 1) / 2);
    const base = at(palm, side, spread * length * (isFoot ? 0.17 : 0.12), dir, length * 0.1);
    const reach = length * (isFoot ? 0.2 : 0.4) * (1 - 0.15 * Math.abs(spread)) * lerp(0.6, 1, free);
    const fingerDir = norm(add(add(mul(dir, Math.cos(curl)), mul(palmNormal, Math.sin(curl))), mul(side, spread * 0.06)));
    prims.push(cone(base, at(base, fingerDir, reach), length * 0.08, length * 0.065, MAT.skin, web, FLAG.mirror));
  }
  // Thumb (or big toe, already among the five toes).
  if (!isFoot) {
    const thumbBase = at(wrist, dir, length * 0.16, side, -length * 0.16);
    const thumbDir = norm(add(add(mul(dir, 0.6), mul(side, -0.4)), mul(palmNormal, 0.45 + 0.3 * Math.sin(curl))));
    prims.push(cone(thumbBase, at(thumbBase, thumbDir, length * 0.32 * lerp(0.6, 1, free)), length * 0.085, length * 0.07, MAT.skin, web, FLAG.mirror));
  }
}

/** The largest distance across the scene's shapes (for sizing the scale bar). */
function extent(prims: Prim[]): number {
  let lo = v3(Infinity, Infinity, Infinity);
  let hi = v3(-Infinity, -Infinity, -Infinity);
  for (const p of prims) {
    if (p.flags & FLAG.subtract || p.shape === SHAPE.plane || p.shape === SHAPE.bound) continue;
    const r = p.shape === SHAPE.ellipsoid ? Math.max(p.b[0], p.b[1], p.b[2]) : Math.max(p.r1, p.r2);
    const ends = p.shape === SHAPE.cone ? [p.a, p.b] : [p.a];
    for (const e of ends) {
      for (const zSign of p.flags & FLAG.mirror ? [1, -1] : [1]) {
        const q: V3 = [e[0], e[1], e[2] * zSign];
        lo = [Math.min(lo[0], q[0] - r), Math.min(lo[1], q[1] - r), Math.min(lo[2], q[2] - r)];
        hi = [Math.max(hi[0], q[0] + r), Math.max(hi[1], q[1] + r), Math.max(hi[2], q[2] + r)];
      }
    }
  }
  return Math.max(hi[0] - lo[0], hi[1] - lo[1]);
}

/** Moves and scales a scene so it's centered and fits in a sphere of radius 1. */
function fit(scene: Omit<Scene, 'era' | 'age'>): Omit<Scene, 'era' | 'age'> {
  let lo = v3(Infinity, Infinity, Infinity);
  let hi = v3(-Infinity, -Infinity, -Infinity);
  const grow = (q: V3, r: number) => {
    lo = [Math.min(lo[0], q[0] - r), Math.min(lo[1], q[1] - r), Math.min(lo[2], q[2] - r)];
    hi = [Math.max(hi[0], q[0] + r), Math.max(hi[1], q[1] + r), Math.max(hi[2], q[2] + r)];
  };
  for (const p of scene.prims) {
    if (p.flags & FLAG.subtract || p.shape === SHAPE.plane) continue;
    const r = p.shape === SHAPE.ellipsoid ? Math.max(p.b[0], p.b[1], p.b[2]) : p.shape === SHAPE.box ? len(p.b) : Math.max(p.r1, p.r2);
    const ends = p.shape === SHAPE.cone ? [p.a, p.b] : [p.a];
    for (const e of ends) for (const zs of p.flags & FLAG.mirror ? [1, -1] : [1]) grow([e[0], e[1], e[2] * zs], r);
  }
  for (const g of scene.glass) grow(g.center, Math.max(...g.radii));
  // Centered in x and y only: mirrored shapes reflect across z = 0, so z must stay put.
  const center: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0];
  const half = [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, Math.max(Math.abs(lo[2]), Math.abs(hi[2]))];
  const scale = 1 / Math.max(half[0], half[1], half[2], 1e-6);
  const place = (q: V3): V3 => mul(sub(q, center), scale);
  const prims = scene.prims.map((p): Prim => {
    const sized: Prim = { ...p, r1: p.r1 * scale, r2: p.shape === SHAPE.ellipsoid ? p.r2 : p.r2 * scale, k: p.k * scale };
    if (p.flags & FLAG.cells) sized.extra = [p.extra[0] / scale, p.extra[1] * scale, 0, 0];
    if (p.shape === SHAPE.plane) return { ...sized, a: place(p.a), b: p.b };
    if (p.shape === SHAPE.ellipsoid || p.shape === SHAPE.box) return { ...sized, a: place(p.a), b: mul(p.b, scale) };
    if (p.shape === SHAPE.cone) return { ...sized, a: place(p.a), b: place(p.b) };
    return { ...sized, a: place(p.a) };
  });
  const glass = scene.glass.map((g) => ({
    ...g,
    center: place(g.center),
    radii: mul(g.radii, scale),
    thickness: g.thickness * scale,
    above: g.above === undefined ? undefined : (g.above - center[1]) * scale,
  }));
  return { ...scene, prims, glass, mmPerUnit: scene.mmPerUnit / scale };
}

/** The scene for the app's day N (day 1 is the day of conception). */
export function sceneForDay(day: number): Scene {
  const age = Math.max(0, Math.round(day) - 1);
  const era: Era = age <= 5 ? 'cells' : age <= 11 ? 'implant' : age <= 19 ? 'disc' : age <= 41 ? 'embryo' : 'body';
  const build = { cells, implant, disc, embryo, body }[era];
  return { era, age, ...fit(build(age)) };
}
