// Fruit drawings (large). Each entry in DRAWINGS is keyed by the fruit's name
// and draws it at true size; SIZES gives the preview size (cm). See
// exemplars.mjs for the conventions and the house style.
//
// Same order as the exemplars: the body (cast shadow, color, shading), surface
// detail, the ink outline, a highlight on the upper left, then stems.
//
// Most of these fruits are covered in a pattern that wraps around them
// (areoles, facets, spines). The helpers below place things on the skin of a
// fruit seen from the side: a point on a unit sphere is carried onto the
// fruit's own outline, with its depth (to draw back to front) and the way the
// skin faces there (for spines, and for the light from the upper left).

import { INK, ellipse, mix, random, rotatePoint, shade, smoothClosed, smoothOpen } from '../kit.mjs';
import { stem } from './exemplars.mjs';

// ---------- Shared helpers ----------

const rad = (deg) => (deg * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((c) => c / l);
};

/** Where the light comes from: up, to the left and a little in front (x right, y up, z toward us). */
const LIGHT = unit([-0.5, 0.55, 0.67]);

/** How many display pixels the drawing has for one millimetre, at the current zoom. */
const pxPerMm = (art) => 1 / art.u(1);

/** Below this many display pixels long, a grain is drawn as a plain speck. */
const SPECK_PX = 12;

/**
 * Draws a magnified grain at its enlarged size instead of letting the
 * magnifier scale a sub-millimetre drawing up (as small.mjs does for seeds):
 * rough.js rounds hachure gaps to whole units and adds a fixed 0.3 unit of
 * wobble to curves, which would swamp a drawing a fraction of a unit across.
 */
function unzoomed(art, { cx, cy, L, W }, draw) {
  const z = art.zoom;
  if (Math.abs(z - 1) < 1e-9) return draw({ cx, cy, L, W });
  art.zoomed(1 / z, cx, cy, () => draw({ cx, cy, L: L * z, W: W * z }));
}

/** An oval turned by `angle` (deg) about its own centre. */
function turnedOval(x, y, rx, ry, angle = 0) {
  if (!angle) return ellipse(x, y, rx, ry);
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push(rotatePoint([x + Math.cos(a) * rx, y + Math.sin(a) * ry], x, y, angle));
  }
  return smoothClosed(pts);
}

/** An oval offset from (cx, cy) by (dx, dy), both turned with a tilted fruit. */
function turnedAround(cx, cy, angle, dx, dy, a, b) {
  const [x, y] = rotatePoint([cx + dx, cy + dy], cx, cy, angle);
  return turnedOval(x, y, a, b, angle);
}

/**
 * A fruit body like art.body (which still gives the cast shadow and base
 * color), with the shading clipped to the fruit so the lit patch never spills
 * onto the hand, and its ovals turned with a tilted fruit. `beneath` draws
 * color and texture that the shading should fall across. A soft second layer
 * of shading (see halfTone) eases the light into the shadow. The ink outline
 * is left to the caller, after the surface detail.
 */
function shadedBody(art, d, { fill, shadow = shade(fill, -0.22), lit = shade(fill, 0.18), cx, cy, rx, ry, angle = 0, hatchShadow = true, shadowOpacity = 0.45, litOpacity = 0.6, soft = 0.12, beneath = null }) {
  art.body(d, { fill, outline: false });
  const ov = (dx, dy, a, b) => turnedAround(cx, cy, angle, dx, dy, a, b);
  art.clipped(d, () => {
    if (beneath) beneath();
    if (soft) halfTone(art, d, shadow, { cx, cy, rx, ry, angle, opacity: soft });
    art.shadowFill(d, shadow, { except: ov(-rx * 0.2, -ry * 0.22, rx * 0.86, ry * 0.84), opacity: shadowOpacity });
    if (hatchShadow) art.hatch(d, shade(shadow, -0.2), { except: ov(-rx * 0.08, -ry * 0.1, rx * 0.95, ry * 0.93), opacity: 0.4, angle: -50 });
    // The lit patch in two soft steps, so its edge doesn't cut across the detail.
    art.fill(ov(-rx * 0.3, -ry * 0.32, rx * 0.5, ry * 0.44), lit, { opacity: litOpacity * 0.45 });
    art.fill(ov(-rx * 0.34, -ry * 0.36, rx * 0.36, ry * 0.3), lit, { opacity: litOpacity * 0.6 });
  });
}

/**
 * The soft second layer of shading: two faint shadows reaching further
 * toward the light than the main one, so the fruit turns away from the
 * light gradually instead of at one hard edge. Clipped to the fruit.
 */
function halfTone(art, d, color, { cx, cy, rx, ry, angle = 0, opacity = 0.12 }) {
  const ov = (dx, dy, a, b) => turnedAround(cx, cy, angle, dx, dy, a, b);
  art.clipped(d, () => {
    art.shadowFill(d, color, { except: ov(-rx * 0.3, -ry * 0.32, rx * 0.86, ry * 0.84), opacity });
    art.shadowFill(d, color, { except: ov(-rx * 0.42, -ry * 0.44, rx * 0.84, ry * 0.82), opacity: opacity * 0.7 });
  });
}

/**
 * A thin band of reflected light just inside the shadow-side edge (light
 * bounced up from the palm), fading out at both ends. `outline` is the
 * fruit's edge as points in order round it; the band runs along the part
 * facing `dir` (deg on screen, 0 = right, 90 = down), `spread` either side.
 */
function rimLight(art, d, outline, cx, cy, color, { widthPx = 2.4, insetPx = 2.6, opacity = 0.55, dir = 48, spread = 68 } = {}) {
  const arc = arcToward(resample(outline, 160), cx, cy, rad(dir), rad(spread));
  if (arc.length < 6) return;
  const band = arc.map(([x, y]) => {
    const [ux, uy] = unit([cx - x, cy - y]);
    return [x + ux * art.u(insetPx), y + uy * art.u(insetPx)];
  });
  const n = band.length;
  const line = { color, double: false, roughness: 0.4, wobblePx: 0.5 };
  art.clipped(d, () => {
    art.ink(smoothOpen(band), { ...line, width: widthPx * 0.65, opacity: opacity * 0.55 });
    art.ink(smoothOpen(band.slice(Math.floor(n * 0.18), Math.ceil(n * 0.82))), { ...line, width: widthPx, opacity: opacity * 0.6 });
  });
}

/** The shadow side again, laid over surface detail so it dims there too (clipped to the fruit). */
function shadowOver(art, d, color, { cx, cy, rx, ry, angle = 0, opacity = 0.3 }) {
  art.clipped(d, () => art.shadowFill(d, color, { except: turnedAround(cx, cy, angle, -rx * 0.2, -ry * 0.22, rx * 0.86, ry * 0.84), opacity }));
}

/**
 * A fruit outline from its width profile: long axis vertical, then turned by
 * `angle` (deg) about (cx, cy). (As in medium.mjs.)
 *   hw(t)   half-width at t (0 = top, 1 = bottom), any scale: it is normalized
 *           so the widest point is W / 2. It should fall to 0 at both ends.
 *   bend(t) sideways drift of the axis at t, as a fraction of W / 2.
 *   lean(t) how much fuller the right side is than the left at t (0 = even).
 * `local(t, s)` is a point on the visible face before turning, with s = -1 … 1
 * across; `at(t, s)` is the same point turned. `outline` is the list of
 * points round the edge (turned), for drawing a bumpy rim.
 */
function profileShape(cx, cy, L, W, hw, { n = 24, bend = () => 0, lean = () => 0, angle = 0, wobble = 0.012, seed = 'shape', topDip = 0 } = {}) {
  let max = 0;
  for (let i = 1; i < 400; i++) max = Math.max(max, hw(i / 400));
  const half = (t) => (Math.max(0, hw(Math.min(1, Math.max(0, t)))) / max) * (W / 2);
  const axis = (t) => [cx + bend(t) * (W / 2), cy - L / 2 + t * L];
  const turn = (p) => (angle ? rotatePoint(p, cx, cy, angle) : p);
  const rnd = random(seed);
  const right = [];
  const left = [];
  for (let i = 1; i < n; i++) {
    const t = (1 - Math.cos((Math.PI * i) / n)) / 2;
    const [ax, ay] = axis(t);
    right.push([ax + half(t) * (1 + lean(t)) * (1 + (rnd() * 2 - 1) * wobble), ay]);
    left.push([ax - half(t) * (1 - lean(t)) * (1 + (rnd() * 2 - 1) * wobble), ay]);
  }
  const top = axis(0);
  top[1] += topDip * L;
  const outline = [top, ...right, axis(1), ...left.reverse()].map(turn);
  const local = (t, s, dy = 0) => {
    const [ax, ay] = axis(t);
    return [ax + s * half(t) * (1 + lean(t) * s), ay + dy];
  };
  return { d: smoothClosed(outline), outline, half, axis, turn, local, at: (t, s, dy = 0) => turn(local(t, s, dy)) };
}

/** A soft patch of color: nested faint ovals, so its edge fades out. */
function blush(art, x, y, rx, ry, color, { opacity = 0.14, steps = 6, angle = 0, inner = 0.3 } = {}) {
  for (let i = 0; i < steps; i++) {
    const f = 1 - (i / Math.max(1, steps - 1)) * (1 - inner);
    art.fill(turnedOval(x, y, rx * f, ry * f, angle), color, { opacity });
  }
}

/**
 * Places points of a unit sphere (x right, y up, z toward us) on the skin of
 * a profile shape. Each latitude lands where the same share of the skin lies
 * above it, so points spread evenly over the sphere stay evenly spread over
 * the fruit. Returns `place(p)`: the point on screen ({x, y}), its depth z (mm
 * toward us), the skin's normal on screen (nx, ny: short where the skin faces
 * us) and toward us (nz), the way down the skin toward the blossom end on
 * screen (dx, dy: short where it runs away from us), and `lit` (-1 … 1), how
 * squarely the skin faces the light.
 */
function skinOf(shape, L, angle = 0) {
  const N = 240;
  const slope = (t) => {
    const a = clamp(t - 0.004, 0, 1);
    const b = clamp(t + 0.004, 0, 1);
    return (shape.half(b) - shape.half(a)) / (b - a);
  };
  // Skin area above each height, top to bottom.
  const cum = [0];
  for (let i = 1; i <= N; i++) {
    const t = (i - 0.5) / N;
    const k = slope(t) / L;
    cum.push(cum[i - 1] + shape.half(t) * Math.sqrt(1 + k * k));
  }
  const total = cum[N];
  const heightAt = (share) => {
    const target = share * total;
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < target) lo = mid;
      else hi = mid;
    }
    return (lo + (target - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo])) / N;
  };
  const ca = Math.cos(rad(angle));
  const sa = Math.sin(rad(angle));
  return ([x, y, z]) => {
    const t = heightAt(clamp((1 - y) / 2, 0, 1));
    const ring = Math.hypot(x, z);
    const s = ring < 1e-9 ? 0 : x / ring;
    const c = ring < 1e-9 ? 1 : z / ring;
    const [px, py] = shape.at(t, s);
    // Normal of a surface of revolution: out from the axis, tipped by the slope of the outline.
    const k = slope(t) / L;
    const [n0, n1, n2] = unit([s, k, c]);
    const nx = n0 * ca + n1 * sa; // on screen (y down), turned with the fruit
    const ny = n0 * sa - n1 * ca;
    // Down the skin along a meridian (y up), then on screen.
    const [m0, m1] = unit([k * s, -1, k * c]);
    return {
      x: px,
      y: py,
      z: shape.half(t) * c,
      nx,
      ny,
      nz: n2,
      dx: m0 * ca + m1 * sa,
      dy: m0 * sa - m1 * ca,
      t,
      s,
      lit: nx * LIGHT[0] - ny * LIGHT[1] + n2 * LIGHT[2],
    };
  };
}

/** n points spread evenly over the unit sphere (a Fibonacci lattice), nudged a little and turned off the poles. */
function spherePoints(n, { seed = 'sphere', jitter = 0.18, tilt = 0.5 } = {}) {
  const rnd = random(seed);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const gap = Math.sqrt((4 * Math.PI) / n);
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    const p = [Math.cos(a) * r, y, Math.sin(a) * r].map((v) => v + (rnd() * 2 - 1) * jitter * gap);
    // Turn about the z axis so the lattice's poles aren't at the fruit's ends.
    out.push(unit([p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]));
  }
  return out;
}

/**
 * A honeycomb wrapped over the half of a ball that faces us: a jittered hex
 * lattice laid flat, then rolled onto the sphere so distance from the middle
 * becomes arc (cells narrow toward the rim, as on a ball). `cell` is the
 * spacing in radians of arc; `squash` (< 1) packs the rows closer, so cells
 * stay round on a fruit that is longer than it is wide. Returns the cells
 * (centre and six corners) and the walls between them, as unit vectors
 * (x right, y up, z toward us), each with `dist`, its arc from the middle.
 */
function honeycomb({ cell = 0.3, jitter = 0.2, rotate = 0, squash = 1, seed = 'comb' } = {}) {
  const w = cell;
  const s = w / Math.sqrt(3);
  const h = 1.5 * s;
  const cos = Math.cos(rad(rotate));
  const sin = Math.sin(rad(rotate));
  const limb = Math.PI / 2;
  const toSphere = (u, v) => {
    const ru = u * cos - v * sin;
    const rv = (u * sin + v * cos) * squash;
    const dist = Math.hypot(ru, rv);
    const d = Math.min(dist, limb);
    const a = Math.atan2(rv, ru);
    return { p: [Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)], dist };
  };
  const vertices = new Map();
  const vertex = (x, y) => {
    const key = `${Math.round(x / (w / 2))},${Math.round(y / (s / 2))}`;
    let v = vertices.get(key);
    if (!v) {
      const r = random(`${seed}:${key}`);
      v = { key, ...toSphere(x + (r() * 2 - 1) * jitter * s, y + (r() * 2 - 1) * jitter * s) };
      vertices.set(key, v);
    }
    return v;
  };
  const rows = Math.ceil(limb / (h * Math.min(1, squash))) + 2;
  const cols = Math.ceil(limb / (w * Math.min(1, squash))) + 2;
  const cells = [];
  const walls = new Map();
  for (let r = -rows; r <= rows; r++) {
    for (let c = -cols; c <= cols; c++) {
      const x0 = (c + (r & 1 ? 0.5 : 0)) * w;
      const y0 = r * h;
      const ring = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        ring.push(vertex(x0 + s * Math.cos(a), y0 + s * Math.sin(a)));
      }
      if (ring.every((v) => v.dist > limb)) continue;
      cells.push({ centre: toSphere(x0, y0), ring });
      for (let i = 0; i < 6; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % 6];
        if (a.dist > limb && b.dist > limb) continue;
        const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
        if (!walls.has(key)) walls.set(key, [a, b]);
      }
    }
  }
  return { cells, walls: [...walls.values()] };
}

/** Points along the closed smooth curve through `pts` (the same curve smoothClosed draws). */
function sampleClosed(pts, per = 4) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const m = 1 - t;
      out.push([0, 1].map((j) => m * m * m * p1[j] + 3 * m * m * t * c1[j] + 3 * m * t * t * c2[j] + t * t * t * p2[j]));
    }
  }
  return out;
}

/** The run of `points` (in order round a blob centred on (cx, cy)) facing within `spread` radians of the direction `dir`. */
function arcToward(points, cx, cy, dir, spread) {
  const n = points.length;
  const inside = points.map(([x, y]) => {
    const a = Math.atan2(y - cy, x - cx) - dir;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= spread;
  });
  let start = -1;
  for (let i = 0; i < n; i++) {
    if (inside[i] && !inside[(i - 1 + n) % n]) {
      start = i;
      break;
    }
  }
  if (start < 0) return [];
  const run = [];
  for (let k = 0; k < n && inside[(start + k) % n]; k++) run.push(points[(start + k) % n]);
  return run;
}

/** Pushes the points of a closed outline in or out along its normal by bump(i) (mm). */
function pushOut(points, bump) {
  const n = points.length;
  // Which way is out: the outline's signed area says whether it runs clockwise.
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % n];
    area += x1 * y2 - x2 * y1;
  }
  const sign = area > 0 ? 1 : -1;
  return points.map(([x, y], i) => {
    const [ax, ay] = points[(i - 1 + n) % n];
    const [bx, by] = points[(i + 1) % n];
    const [tx, ty] = unit([bx - ax, by - ay]);
    const k = bump(i);
    return [x + ty * sign * k, y - tx * sign * k];
  });
}

/** Resamples a closed outline (a list of points) into `n` points evenly spaced along it. */
function resample(points, n) {
  const pts = sampleClosed(points, 8);
  const len = [0];
  for (let i = 1; i <= pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i % pts.length][0] - pts[i - 1][0], pts[i % pts.length][1] - pts[i - 1][1]));
  const total = len[pts.length];
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / n) * total;
    while (len[j + 1] < target) j++;
    const f = (target - len[j]) / Math.max(1e-9, len[j + 1] - len[j]);
    const a = pts[j];
    const b = pts[(j + 1) % pts.length];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/** Convex hull of a set of points (monotone chain), counter-clockwise. */
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

const polygon = (pts) => `M ${pts.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join(' L ')} Z`;

// ---------- Hibiscus pollen grain: a golden ball studded with little cones ----------

const POLLEN = { fill: '#EDBD3B', shadow: '#BF8423', lit: '#FCE07A', spineDark: '#B47A1E', spineMid: '#F0C445', spineLit: '#FFEFA0', pore: '#80500F', edge: '#6B4512' };

export function hibiscusPollen(art, geometry) {
  unzoomed(art, geometry, ({ cx, cy, L, W }) => {
    const R = Math.min(L, W) / 2;
    if (L * pxPerMm(art) < SPECK_PX) {
      // In the palm: a golden speck with a fine ink edge, a pixel bigger all round.
      const d = ellipse(cx, cy, R + art.u(1), R + art.u(1));
      art.transformed(`translate(${art.u(1)} ${art.u(1.5)})`, () => art.fill(d, INK, { opacity: 0.16, roughness: 0 }));
      art.fill(d, POLLEN.fill, { roughness: 0 });
      art.ink(d, { width: 1, roughness: 0.2, wobblePx: 0.3, double: false, opacity: 0.9 });
      return;
    }
    // The ball itself; the spines reach out to the grain's full size.
    const r = R * 0.78;
    const h = R - r;
    const count = 92;
    const spines = spherePoints(count, { seed: 'hibiscus-spines', jitter: 0.1, tilt: 0.7 });
    const gap = Math.sqrt((4 * Math.PI) / count);
    const b = r * gap * 0.29; // radius of a spine's base
    const at = ([x, y], k = r) => [cx + x * k, cy - y * k];
    const litOf = ([x, y, z]) => x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
    /**
     * One cone: its round base lies on the ball, foreshortened, and its tip
     * points straight out. Shaded like a little hill: a darker body, a lit
     * face toward the upper left, and a glint at the tip.
     */
    const cone = (p) => {
      const [x, y, z] = p;
      const rho = Math.hypot(x, y);
      const [ex, ey] = rho < 1e-6 ? [1, 0] : [x / rho, -y / rho]; // outward on screen
      const [px, py] = [-ey, ex];
      const [bx, by] = at(p);
      const disc = (k, dx = 0, dy = 0) => {
        const ring = [];
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          ring.push([bx + dx + Math.cos(a) * b * k * px + Math.sin(a) * b * k * Math.abs(z) * ex, by + dy + Math.cos(a) * b * k * py + Math.sin(a) * b * k * Math.abs(z) * ey]);
        }
        return ring;
      };
      const tip = at(p, r + h);
      const outline = polygon(hull([...disc(1), tip]));
      const lit = litOf(p);
      const tone = smoothstep(-0.55, 0.9, lit);
      art.fill(outline, mix(POLLEN.spineDark, POLLEN.spineMid, tone), { roughness: 0 });
      // The lit face: the same cone, thinner and nudged toward the light.
      const lx = -b * 0.32;
      const ly = -b * 0.38;
      const face = polygon(hull([...disc(0.55, lx, ly), [tip[0] + lx * 0.4, tip[1] + ly * 0.4]]));
      art.clipped(outline, () => art.fill(face, mix(POLLEN.spineMid, POLLEN.spineLit, tone), { roughness: 0, opacity: 0.95 }));
      art.dots([[tip[0] - b * 0.12, tip[1] - b * 0.14]], b * 0.2, '#FFFBE6', { opacity: 0.25 + 0.7 * smoothstep(-0.3, 0.7, lit) });
      // Seen end-on a cone is a soft stud, not a ring: a lighter line there.
      art.ink(outline, { width: 0.8, color: POLLEN.edge, double: false, roughness: 0.25, wobblePx: 0.3, opacity: 0.45 + 0.45 * smoothstep(0.25, 0.75, rho) });
    };
    // Spines just behind the rim poke out past it: drawn first, so the ball hides their bases.
    for (const p of spines.filter(([, , z]) => z < 0 && z > -0.6).sort((a, c) => a[2] - c[2])) cone(p);
    const body = ellipse(cx, cy, r, r);
    art.body(body, { fill: POLLEN.fill, shadow: POLLEN.shadow, lit: POLLEN.lit, cx, cy, rx: r, ry: r, outline: false, hatchShadow: false });
    halfTone(art, body, POLLEN.shadow, { cx, cy, rx: r, ry: r, opacity: 0.14 });
    // Points spread over the face of the ball, for texture.
    const rnd = random('hibiscus-stipple');
    const onFace = () => {
      const a = rnd() * Math.PI * 2;
      const k = Math.sqrt(rnd()) * 0.97;
      return [Math.cos(a) * k, -Math.sin(a) * k, Math.sqrt(1 - k * k)];
    };
    // The exine's fine granules, pale where the light catches them.
    const granules = [];
    for (let i = 0; i < 420; i++) {
      const q = onFace();
      if (litOf(q) > -0.1) granules.push(at(q));
    }
    art.dots(granules, art.u(0.42), POLLEN.spineLit, { opacity: 0.6 });
    // Stippled shading, as in a botanical plate: dense on the shadow side, sparse in the light.
    const stipple = [];
    for (let i = 0; i < 1000 && stipple.length < 300; i++) {
      const q = onFace();
      if (rnd() < smoothstep(0.75, -0.3, litOf(q)) * 0.9) stipple.push(at(q));
    }
    art.dots(stipple, art.u(0.5), POLLEN.edge, { opacity: 0.45 });
    // Warm light bounced back into the shadowed edge.
    const ring = [];
    for (let i = 0; i < 48; i++) ring.push([cx + Math.cos((i / 48) * Math.PI * 2) * r, cy + Math.sin((i / 48) * Math.PI * 2) * r]);
    rimLight(art, body, ring, cx, cy, '#FFE59A', { widthPx: 2.2, insetPx: 2.2, opacity: 0.6 });
    // Tiny pores, scattered between the spines.
    const pores = spherePoints(150, { seed: 'hibiscus-pores', jitter: 0.25, tilt: 1.9 }).filter(
      (q) => q[2] > 0.3 && spines.every((p) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] < Math.cos(gap * 0.42)),
    );
    for (const q of pores) {
      const [x, y, z] = q;
      const rho = Math.hypot(x, y);
      const ang = rho < 1e-6 ? 0 : (Math.atan2(-y, x) * 180) / Math.PI;
      const [qx, qy] = at(q);
      const pr = b * 0.4;
      art.fill(turnedOval(qx, qy, pr * z, pr, ang), POLLEN.pore, { opacity: 0.7, roughness: 0 });
      art.fill(turnedOval(qx + pr * 0.3, qy + pr * 0.35, pr * z * 0.45, pr * 0.5, ang), POLLEN.spineLit, { opacity: 0.55, roughness: 0 });
    }
    art.ink(body, { width: 2 });
    art.highlight(`M ${cx - r * 0.7} ${cy + r * 0.02} Q ${cx - r * 0.66} ${cy - r * 0.5} ${cx - r * 0.24} ${cy - r * 0.7}`, { widthPx: 2.6, opacity: 0.75 });
    for (const p of spines.filter(([, , z]) => z >= 0).sort((a, c) => a[2] - c[2])) cone(p);
  });
}

// ---------- Atemoya: a pale green heart of rounded, fused bumps ----------

const ATEMOYA = {
  seam: '#E8E0A0',
  skin: '#A8CC92',
  blue: '#9CC8AA',
  yellow: '#C2D486',
  shadow: '#5F9467',
  lit: '#E0EFC2',
  rim: '#557A4C',
  gleam: '#F4FADC',
  pip: '#7A6E3E',
  reflect: '#D8EDB8',
};

/** A closed outline made knobbly: rounded bumps, about `size` mm apart, with creases between them. */
function knobbly(outline, { size, depth, seed }) {
  const n = 240;
  const pts = resample(outline, n);
  let perimeter = 0;
  for (let i = 0; i < n; i++) perimeter += Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]);
  const step = (size / perimeter) * n;
  const rnd = random(seed);
  const knobs = [];
  for (let at = rnd() * step; at < n; at += step * (0.8 + rnd() * 0.4)) knobs.push({ at, k: 0.8 + rnd() * 0.4 });
  const bump = (i) => {
    // The knob this point is on: the last one starting at or before it, or
    // (before the first) the last knob of the round, wrapping past the start.
    const last = knobs.length - 1;
    let k = -1;
    for (let j = 0; j <= last; j++) if (knobs[j].at <= i) k = j;
    const from = k < 0 ? knobs[last].at - n : knobs[k].at;
    const to = k < 0 ? knobs[0].at : k < last ? knobs[k + 1].at : knobs[0].at + n;
    if (k < 0) k = last;
    const f = (i - from) / (to - from);
    return (Math.sin(Math.PI * f) ** 0.45 * knobs[k].k - 0.6) * depth;
  };
  return smoothClosed(pushOut(pts, bump));
}

export function atemoya(art, { cx, cy, L, W }) {
  const angle = 8;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.36) * Math.pow(1 - t, 0.66), { n: 30, angle, seed: 'atemoya', topDip: 0.045, wobble: 0.004 });
  // The rim is knobbly: each areole at the edge bulges out of the silhouette.
  const cell = 0.36;
  const d = knobbly(shape.outline, { size: cell * Math.min(rx, ry) * 0.95, depth: Math.min(rx, ry) * 0.075, seed: 'atemoya-knobs' });
  const place = skinOf(shape, L, angle);
  const comb = honeycomb({ cell, jitter: 0.22, rotate: 9, seed: 'atemoya-comb' });
  shadedBody(art, d, {
    fill: ATEMOYA.seam,
    shadow: ATEMOYA.shadow,
    lit: ATEMOYA.lit,
    cx,
    cy: cy - ry * 0.05,
    rx,
    ry,
    angle,
    hatchShadow: false,
    shadowOpacity: 0.5,
    litOpacity: 0.45,
    beneath: () => {
      const cellRnd = random('atemoya-cells');
      const cells = comb.cells
        .map((c) => ({ corners: c.ring.map((v) => place(v.p)), centre: place(c.centre.p) }))
        .sort((a, b) => a.centre.z - b.centre.z);
      // A ripening flush: the seams yellow first, low on the sunny side.
      blush(art, ...shape.at(0.62, -0.2), rx * 0.75, ry * 0.5, '#F2DE86', { opacity: 0.12, angle });
      const pips = [];
      for (const { corners, centre } of cells) {
        const mx = corners.reduce((sum, q) => sum + q.x, 0) / 6;
        const my = corners.reduce((sum, q) => sum + q.y, 0) / 6;
        const pull = 0.82;
        const pts = corners.map((q) => [mx + (q.x - mx) * pull, my + (q.y - my) * pull]);
        const blob = smoothClosed(pts);
        const tint = cellRnd();
        art.fill(blob, tint < 0.4 ? mix(ATEMOYA.skin, ATEMOYA.blue, tint * 1.5) : mix(ATEMOYA.skin, ATEMOYA.yellow, (tint - 0.4) * 0.9), { roughness: 0 });
        const ring = sampleClosed(pts, 5);
        const inset = (p, k) => [mx + (p[0] - mx) * k, my + (p[1] - my) * k];
        // Each bump is a little dome: shadowed low on the right, a soft lit cap up on the left.
        const darkArc = arcToward(ring, mx, my, rad(55), rad(85)).map((p) => inset(p, 0.82));
        const litArc = arcToward(ring, mx, my, rad(-125), rad(65)).map((p) => inset(p, 0.7));
        if (darkArc.length > 2) art.ink(smoothOpen(darkArc), { width: 2.4, color: ATEMOYA.shadow, double: false, roughness: 0.4, wobblePx: 0.5, opacity: 0.5 });
        if (centre.nz > 0.3) {
          const bw = (Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))) / 2;
          const bh = (Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]))) / 2;
          art.fill(ellipse(mx - bw * 0.2, my - bh * 0.24, bw * 0.46, bh * 0.38), ATEMOYA.gleam, { opacity: 0.3, roughness: 0 });
        }
        if (litArc.length > 2) art.ink(smoothOpen(litArc), { width: 1.8, color: ATEMOYA.gleam, double: false, roughness: 0.4, wobblePx: 0.5, opacity: 0.7 });
        art.ink(blob, { width: 1.1, color: ATEMOYA.rim, double: false, roughness: 0.5, wobblePx: 0.6, opacity: 0.7 });
        // The tiny dark point at the crown of each bump, where its flower part was.
        if (centre.nz > 0.35) pips.push([mx + art.u(0.3), my + art.u(0.3)]);
      }
      art.dots(pips, art.u(0.85), ATEMOYA.pip, { opacity: 0.65 });
      // A fine, pale bloom of specks over the skin.
      const rs = random('atemoya-specks');
      const specks = [];
      for (let i = 0; i < 260; i++) {
        const t = 0.05 + rs() * 0.9;
        if (rs() * (W / 2) > shape.half(t)) continue;
        specks.push(shape.at(t, Math.sin(rad((rs() * 2 - 1) * 80))));
      }
      art.dots(specks, art.u(0.42), '#F6F9E4', { opacity: 0.55 });
    },
  });
  rimLight(art, d, shape.outline, cx, cy, ATEMOYA.reflect, { opacity: 0.6 });
  art.ink(d, { width: 2.4, roughness: 0.6 });
  art.highlight(smoothOpen([shape.at(0.55, -0.8), shape.at(0.36, -0.8), shape.at(0.2, -0.6)]), { opacity: 0.7 });
  // The stem rises from a small woody scar ringed by the remains of the calyx.
  const [tx, ty] = shape.at(0.045, 0);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    const sr = Math.max(art.u(5.5), rx * 0.1);
    const scar = ellipse(tx, ty + art.u(2.5), sr, sr * 0.42);
    art.fill(scar, '#8C7A48');
    art.fill(ellipse(tx + sr * 0.12, ty + art.u(2.5) + sr * 0.08, sr * 0.75, sr * 0.26), '#5E5230', { opacity: 0.5 });
    art.ink(scar, { width: 1.3, double: false, opacity: 0.9 });
    stem(art, tx, ty + art.u(3), ry * 0.2, Math.max(art.u(6), rx * 0.11), '#6E5E36', 0.18);
  });
}

// ---------- Mamey sapote: a russet-brown football, rough as sandpaper ----------

const MAMEY = {
  skin: '#A86A3E',
  shadow: '#6E3F23',
  lit: '#D6A06A',
  light: '#EAC89C',
  dark: '#55321D',
  scurf: '#BFA27C',
  warm: '#C9773E',
  flesh: '#F5875A',
  fleshLit: '#FDB892',
  cut: '#C8552D',
  reflect: '#E0A878',
};

export function mameySapote(art, { cx, cy, L, W }) {
  const angle = -16;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.7) * Math.pow(1 - t, 0.78), { n: 26, angle, seed: 'mamey', wobble: 0.012 });
  /** Points spread over the face, fewer where the fruit narrows: [x, y, t, s]. */
  const spread = (count, seed, theta = 84) => {
    const rnd = random(seed);
    const out = [];
    for (let i = 0; i < count; i++) {
      const t = 0.02 + rnd() * 0.96;
      if (rnd() * (W / 2) > shape.half(t)) continue;
      const s = Math.sin(rad((rnd() * 2 - 1) * theta));
      out.push([...shape.at(t, s), t, s]);
    }
    return out;
  };
  shadedBody(art, shape.d, {
    fill: MAMEY.skin,
    shadow: MAMEY.shadow,
    lit: MAMEY.lit,
    cx,
    cy,
    rx,
    ry,
    angle,
    beneath: () => {
      // Patchy russet: a greyer, scurfy cap round the stem end, warmer cinnamon on the sunny side.
      blush(art, ...shape.at(0.08, 0.05), rx * 0.75, ry * 0.3, MAMEY.scurf, { opacity: 0.15, angle });
      blush(art, ...shape.at(0.45, -0.35), rx * 0.65, ry * 0.42, MAMEY.warm, { opacity: 0.1, angle });
      blush(art, ...shape.at(0.78, 0.3), rx * 0.55, ry * 0.3, '#8A5232', { opacity: 0.1, angle });
      // Sandpaper: a dense stipple of fine pale and dark grains, with a few coarser flecks.
      const pale = [];
      const dark = [];
      const coarse = [];
      const rp = random('mamey-pick');
      for (const [x, y] of spread(4200, 'mamey-grain')) {
        const pick = rp();
        (pick < 0.5 ? pale : pick < 0.93 ? dark : coarse).push([x, y]);
      }
      art.dots(pale, art.u(0.38), MAMEY.light, { opacity: 0.5 });
      art.dots(dark, art.u(0.38), MAMEY.dark, { opacity: 0.42 });
      art.dots(coarse, art.u(0.75), MAMEY.light, { opacity: 0.45 });
      // Lenticels: tiny pits, dark with a pale lower lip.
      const pits = spread(150, 'mamey-pits', 76).map(([x, y]) => [x, y]);
      art.dots(pits, art.u(0.7), MAMEY.dark, { opacity: 0.5 });
      art.dots(
        pits.map(([x, y]) => [x + art.u(0.45), y + art.u(0.55)]),
        art.u(0.5),
        MAMEY.light,
        { opacity: 0.55 },
      );
    },
  });
  rimLight(art, shape.d, shape.outline, cx, cy, MAMEY.reflect, { opacity: 0.55 });
  art.ink(shape.d, { width: 2.4 });
  // Matte skin: only a soft sheen.
  art.highlight(smoothOpen([shape.at(0.62, -0.78), shape.at(0.42, -0.8), shape.at(0.24, -0.64)]), { opacity: 0.38 });
  // A thumbnail scrape near the stem shows the salmon flesh: how a mamey is
  // checked for ripeness. Torn brown skin round its edge.
  const [sx, sy] = shape.at(0.23, -0.3);
  const tilt = angle - 24;
  const rr = random('mamey-scratch');
  const scrape = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const k = 0.86 + rr() * 0.26;
    scrape.push(rotatePoint([sx + Math.cos(a) * rx * 0.13 * k, sy + Math.sin(a) * rx * 0.065 * k], sx, sy, tilt));
  }
  const scratch = smoothClosed(scrape);
  art.fill(scratch, MAMEY.flesh, { roughness: 0.3 });
  art.fill(turnedOval(sx + rx * 0.01, sy + rx * 0.012, rx * 0.075, rx * 0.03, tilt), MAMEY.fleshLit, { opacity: 0.85 });
  // Its upper wall in shadow, where the skin has been cut through.
  art.clipped(scratch, () => art.ink(smoothOpen(scrape.slice(7, 14).map(([x, y]) => [x + art.u(0.9), y + art.u(1.2)])), { width: 2.6, color: MAMEY.cut, double: false, opacity: 0.55 }));
  art.ink(scratch, { width: 1.4, color: MAMEY.dark, double: false, roughness: 0.7 });
  art.dots(
    scrape.filter((_, i) => i % 3 === 1).map(([x, y]) => [x + (x - sx) * 0.12, y + (y - sy) * 0.12]),
    art.u(0.7),
    MAMEY.light,
    { opacity: 0.7 },
  );
  // The blossom end: a little dried point.
  const [bx, by] = shape.at(0.985, 0);
  art.transformed(`rotate(${angle} ${bx} ${by})`, () => {
    const nub = `M ${bx - art.u(3.2)} ${by - art.u(1)} Q ${bx} ${by + art.u(5)} ${bx + art.u(3.2)} ${by - art.u(1)} Z`;
    art.fill(nub, '#4A2E1C');
    art.ink(nub, { width: 1.2, double: false });
  });
  // A short, stout stalk with a cut end, in a woody collar where it joins the fruit.
  art.transformed(`rotate(${angle} ${cx} ${cy})`, () => {
    const [ax, ay] = shape.axis(0);
    const sw = Math.max(rx * 0.16, art.u(7));
    const sl = ry * 0.1;
    const collar = ellipse(ax, ay + sw * 0.5, sw * 0.95, sw * 0.32);
    art.fill(collar, '#8E5E38');
    art.fill(ellipse(ax + sw * 0.15, ay + sw * 0.58, sw * 0.7, sw * 0.18), '#5A3820', { opacity: 0.45 });
    art.ink(collar, { width: 1.3, double: false });
    const stalk = `M ${ax - sw * 0.62} ${ay + sw * 0.55} C ${ax - sw * 0.52} ${ay - sl * 0.3}, ${ax - sw * 0.45} ${ay - sl * 0.75}, ${ax - sw * 0.42} ${ay - sl} L ${ax + sw * 0.42} ${ay - sl} C ${ax + sw * 0.45} ${ay - sl * 0.75}, ${ax + sw * 0.52} ${ay - sl * 0.3}, ${ax + sw * 0.62} ${ay + sw * 0.55} Z`;
    art.fill(stalk, '#7A5434');
    art.hatch(stalk, '#3E2A1A', { angle: -50, gapPx: 3, opacity: 0.4, except: `M ${ax - sw} ${ay + sw} L ${ax - sw} ${ay - sl - sw} L ${ax} ${ay - sl - sw} L ${ax} ${ay + sw} Z` });
    art.ink(stalk, { width: 1.8 });
    const cut = ellipse(ax, ay - sl, sw * 0.42, sw * 0.18);
    art.fill(cut, '#CDA77A');
    art.ink(cut, { width: 1.3 });
  });
}

// ---------- Breadfruit: green, oval, a skin of small raised facets ----------

const BREAD = {
  skin: '#8FBA4A',
  shadow: '#4F8434',
  lit: '#CBE584',
  wall: '#44692A',
  edge: '#E6F3B2',
  dot: '#5B4A22',
  yellow: '#D2CF58',
  latex: '#FBF3DA',
  latexEdge: '#B08A4E',
  scar: '#A98A52',
  reflect: '#C9E58E',
};

export function breadfruit(art, { cx, cy, L, W }) {
  const angle = -10;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.sqrt(t * (1 - t)) * (0.94 + 0.12 * t), { n: 28, angle, seed: 'breadfruit', wobble: 0.008 });
  const place = skinOf(shape, L, angle);
  const cell = 0.16;
  const comb = honeycomb({ cell, jitter: 0.24, rotate: -6, squash: 0.84, seed: 'breadfruit-comb' });
  // The facets at the edge make the outline faintly lumpy.
  const d = knobbly(shape.outline, { size: cell * rx * 0.9, depth: rx * 0.022, seed: 'breadfruit-rim' });
  shadedBody(art, d, {
    fill: BREAD.skin,
    shadow: BREAD.shadow,
    lit: BREAD.lit,
    cx,
    cy,
    rx,
    ry,
    angle,
    beneath: () => {
      // Yellow-green patches where it ripens.
      blush(art, ...shape.at(0.3, 0.5), rx * 0.55, ry * 0.4, BREAD.yellow, { opacity: 0.14, angle });
      blush(art, ...shape.at(0.78, -0.35), rx * 0.5, ry * 0.3, BREAD.yellow, { opacity: 0.12, angle });
      blush(art, ...shape.at(0.95, 0.1), rx * 0.8, ry * 0.3, '#6E9A3A', { opacity: 0.12, angle });
      // Facet by facet, a little yellower or greener than the next.
      const rt = random('breadfruit-tints');
      const yellower = [];
      const greener = [];
      for (const c of comb.cells) {
        const pick = rt();
        if (pick > 0.55) continue;
        const corners = c.ring.map((v) => place(v.p));
        (pick < 0.3 ? yellower : greener).push(`M ${corners.map((q) => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join(' L ')} Z`);
      }
      art.fill(yellower.join(' '), BREAD.yellow, { opacity: 0.22, roughness: 0 });
      art.fill(greener.join(' '), '#6F9A36', { opacity: 0.16, roughness: 0 });
      // The facets: a groove round each one, its far edge catching the light, and a dot in the middle.
      const walls = comb.walls.map(([a, b]) => [place(a.p), place(b.p)]);
      const path = (dx, dy) => walls.map(([a, b]) => `M ${a.x + dx} ${a.y + dy} L ${b.x + dx} ${b.y + dy}`).join(' ');
      art.ink(path(art.u(0.9), art.u(0.9)), { width: 1.1, color: BREAD.edge, double: false, roughness: 0.4, wobblePx: 0.5, opacity: 0.55 });
      art.ink(path(0, 0), { width: 1.1, color: BREAD.wall, double: false, roughness: 0.4, wobblePx: 0.5, opacity: 0.6 });
      // The dried flower tip in the middle of each facet, with a pale fleck of light beside it.
      const dots = comb.cells.map((c) => place(c.centre.p)).filter((q) => q.nz > 0.2);
      art.dots(
        dots.map((q) => [q.x - art.u(0.5), q.y - art.u(0.6)]),
        art.u(0.6),
        BREAD.edge,
        { opacity: 0.55 },
      );
      art.dots(
        dots.map((q) => [q.x, q.y]),
        art.u(0.7),
        BREAD.dot,
        { opacity: 0.75 },
      );
      // A couple of small russet wind scars.
      const rs = random('breadfruit-scars');
      for (const [t, s, k] of [
        [0.56, 0.4, 0.75],
        [0.74, -0.1, 0.55],
      ]) {
        const [x, y] = shape.at(t, s);
        const pts = [];
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const rr = rx * 0.07 * k * (0.7 + rs() * 0.5);
          pts.push([x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * 0.8]);
        }
        const scar = smoothClosed(pts);
        art.fill(scar, BREAD.scar, { opacity: 0.35, roughness: 0.4 });
        art.dots(
          pts.filter((_, i) => i % 2).map(([px, py]) => [x + (px - x) * 0.5, y + (py - y) * 0.5]),
          art.u(0.5),
          '#7A5E34',
          { opacity: 0.5 },
        );
      }
    },
  });
  shadowOver(art, d, BREAD.shadow, { cx, cy, rx, ry, angle, opacity: 0.16 });
  rimLight(art, d, shape.outline, cx, cy, BREAD.reflect, { opacity: 0.6 });
  art.ink(d, { width: 2.4, roughness: 0.7 });
  art.highlight(smoothOpen([shape.at(0.58, -0.8), shape.at(0.38, -0.8), shape.at(0.22, -0.62)]), { opacity: 0.6 });
  // Beads of milky latex that wept from the skin and dried, browning at the edge.
  for (const [t, s, k] of [
    [0.12, -0.3, 1],
    [0.17, 0.24, 0.8],
    [0.3, 0.55, 0.7],
    [0.46, -0.08, 0.85],
    [0.64, 0.6, 0.65],
  ]) {
    const [x, y] = shape.at(t, s);
    const r = art.u(2.1) * k;
    const drop = `M ${x} ${y - r * 1.5} C ${x + r * 1.1} ${y - r * 0.6}, ${x + r} ${y + r}, ${x} ${y + r} C ${x - r} ${y + r}, ${x - r * 1.1} ${y - r * 0.6}, ${x} ${y - r * 1.5} Z`;
    art.fill(drop, BREAD.latex, { roughness: 0 });
    art.ink(drop, { width: 0.9, color: BREAD.latexEdge, double: false, roughness: 0.3, wobblePx: 0.3, opacity: 0.9 });
    art.dots([[x - r * 0.3, y - r * 0.3]], r * 0.3, '#FFFFFF', { opacity: 0.9 });
  }
  // A short stem in a small sunken scar.
  const [tx, ty] = shape.at(0.0, 0);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    const sr = Math.max(art.u(6), rx * 0.11);
    const scar = ellipse(tx, ty + art.u(3.5), sr, sr * 0.38);
    art.fill(scar, '#6E8A36');
    art.fill(ellipse(tx + sr * 0.1, ty + art.u(3.5) + sr * 0.06, sr * 0.7, sr * 0.22), '#3E5A22', { opacity: 0.45 });
    art.ink(scar, { width: 1.2, double: false, opacity: 0.85 });
    stem(art, tx, ty + art.u(3.5), ry * 0.16, Math.max(art.u(7), rx * 0.12), '#7A7034', 0.14);
  });
}

// ---------- Soursop: a lopsided dark green heart with soft, curved spines ----------

const SOURSOP = {
  skin: '#4A8A3E',
  shadow: '#235C38',
  lit: '#8CC66A',
  spine: '#468A3A',
  spineLit: '#B2DA84',
  spineDark: '#2A5A2E',
  tip: '#3B3A1E',
  edge: '#1F3F1F',
  fleck: '#B8DA8C',
  ripe: '#A8C455',
  reflect: '#9CD27A',
};

export function soursop(art, { cx, cy, L, W }) {
  const angle = -12;
  const rx = W / 2;
  const ry = L / 2;
  // A lopsided heart: full shoulders, the right one fuller, narrowing to a blunt tip that veers right.
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.42) * Math.pow(1 - t, 0.7), {
    n: 30,
    angle,
    seed: 'soursop',
    wobble: 0.02,
    bend: (t) => 0.34 * t ** 2.4 - 0.08,
    lean: (t) => 0.09 * Math.sin(Math.PI * t) * (1 - t),
    topDip: 0.012,
  });
  const place = skinOf(shape, L, angle);
  const cell = 0.27;
  const comb = honeycomb({ cell, jitter: 0.2, rotate: 14, squash: 0.7, seed: 'soursop-comb' });
  const len = Math.max(Math.min(rx, ry) * 0.09, art.u(5));
  const width = len * 0.62;
  const rnd = random('soursop-spines');
  /**
   * A soft, fleshy spine, green like the skin with a dry, dark tip: out of
   * the skin, then curling toward the blossom end. Rim spines get a full ink line.
   */
  const spine = (q, rim = false) => {
    const h = len * (0.85 + rnd() * 0.3);
    const curl = 0.55 + rnd() * 0.3;
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const f = i / 6;
      pts.push([q.x + (q.nx * f + q.dx * curl * f * f) * h, q.y + (q.ny * f + q.dy * curl * f * f) * h]);
    }
    // A tapering outline round the centre line, a little swollen at the base.
    const left = [];
    const right = [];
    for (let i = 0; i <= 6; i++) {
      const [x0, y0] = pts[Math.max(0, i - 1)];
      const [x1, y1] = pts[Math.min(6, i + 1)];
      const [ux, uy] = unit([x1 - x0, y1 - y0]);
      const wv = (width / 2) * (1 - i / 6) ** 0.75 * (i === 0 ? 1.15 : 1) + art.u(0.4);
      left.push([pts[i][0] - uy * wv, pts[i][1] + ux * wv]);
      right.push([pts[i][0] + uy * wv, pts[i][1] - ux * wv]);
    }
    const outline = `${smoothOpen([...left, ...right.reverse()])} Z`;
    const tone = smoothstep(-0.6, 0.8, q.lit);
    art.fill(outline, mix(SOURSOP.spineDark, SOURSOP.spine, tone), { roughness: 0 });
    // Light along the flank toward the light, and a darker, drier tip.
    const litSide = left[2][0] * -0.6 + left[2][1] * -0.8 > right[2][0] * -0.6 + right[2][1] * -0.8 ? left : right;
    if (q.lit > -0.2) art.ink(smoothOpen(litSide.slice(0, 5)), { width: 1.1, color: SOURSOP.spineLit, double: false, roughness: 0.3, wobblePx: 0.4, opacity: 0.4 + tone * 0.45 });
    art.ink(smoothOpen(pts.slice(4)), { width: 1.1, color: SOURSOP.tip, double: false, roughness: 0.3, wobblePx: 0.3, opacity: 0.7 });
    art.ink(outline, { width: rim ? 1.25 : 0.95, color: rim ? INK : SOURSOP.edge, double: false, roughness: 0.35, wobblePx: 0.5, opacity: rim ? 0.85 : 0.6 });
  };
  // Spines on the rim stick out sideways from just behind it, evenly spaced round the outline.
  const rimPts = resample(shape.outline, 260);
  let perimeter = 0;
  for (let i = 0; i < 260; i++) perimeter += Math.hypot(rimPts[(i + 1) % 260][0] - rimPts[i][0], rimPts[(i + 1) % 260][1] - rimPts[i][1]);
  const along = rotatePoint([0, 1], 0, 0, angle);
  const top = shape.at(0, 0);
  const step = (cell * rx * 1.1 * 260) / perimeter;
  for (let at = rnd() * step; at < 260 - step * 0.4; at += step * (0.85 + rnd() * 0.3)) {
    const i = Math.floor(at);
    const [x, y] = rimPts[i];
    if (Math.hypot(x - top[0], y - top[1]) < rx * 0.16) continue; // leave the stem end clear
    const [ax, ay] = rimPts[(i + 259) % 260];
    const [bx, by] = rimPts[(i + 1) % 260];
    let [ux, uy] = unit([bx - ax, by - ay]);
    // Outward is to the left of the way round, if the outline runs clockwise on screen.
    const [nx, ny] = [uy, -ux];
    const outward = (x - cx) * nx + (y - cy) * ny > 0 ? 1 : -1;
    if (ux * along[0] + uy * along[1] < 0) [ux, uy] = [-ux, -uy];
    const n = [nx * outward, ny * outward];
    spine({ x: x - n[0] * art.u(2), y: y - n[1] * art.u(2), nx: n[0], ny: n[1], dx: ux * 0.8, dy: uy * 0.8, lit: n[0] * LIGHT[0] - n[1] * LIGHT[1] }, true);
  }
  const spines = comb.cells.filter((c) => c.centre.dist < Math.PI / 2 - cell * 0.35).map((c) => ({ q: place(c.centre.p) }));
  shadedBody(art, shape.d, {
    fill: SOURSOP.skin,
    shadow: SOURSOP.shadow,
    lit: SOURSOP.lit,
    cx,
    cy,
    rx,
    ry,
    angle,
    beneath: () => {
      // Ripening unevenly: a yellower patch low on the sunny side, a deeper green across the shoulder.
      blush(art, ...shape.at(0.62, -0.35), rx * 0.55, ry * 0.32, SOURSOP.ripe, { opacity: 0.13, angle });
      blush(art, ...shape.at(0.25, 0.4), rx * 0.6, ry * 0.3, '#2F6A34', { opacity: 0.1, angle });
      // Fine pale lenticels.
      const rf = random('soursop-flecks');
      const flecks = [];
      for (let i = 0; i < 520; i++) {
        const t = 0.04 + rf() * 0.92;
        if (rf() * (W / 2) > shape.half(t)) continue;
        flecks.push(shape.at(t, Math.sin(rad((rf() * 2 - 1) * 82))));
      }
      art.dots(flecks, art.u(0.45), SOURSOP.fleck, { opacity: 0.5 });
      // The faint net of areoles, one round each spine.
      const walls = comb.walls.map(([a, b]) => [place(a.p), place(b.p)]);
      const path = (dx, dy) => walls.map(([a, b]) => `M ${a.x + dx} ${a.y + dy} L ${b.x + dx} ${b.y + dy}`).join(' ');
      art.ink(path(art.u(0.9), art.u(0.9)), { width: 1.1, color: SOURSOP.fleck, double: false, roughness: 0.5, wobblePx: 0.6, opacity: 0.32 });
      art.ink(path(0, 0), { width: 1.1, color: SOURSOP.spineDark, double: false, roughness: 0.5, wobblePx: 0.6, opacity: 0.4 });
    },
  });
  rimLight(art, shape.d, shape.outline, cx, cy, SOURSOP.reflect, { opacity: 0.55 });
  art.ink(shape.d, { width: 2.4 });
  art.highlight(smoothOpen([shape.at(0.5, -0.78), shape.at(0.32, -0.8), shape.at(0.17, -0.6)]), { opacity: 0.6 });
  for (const { q } of spines.filter((sp) => sp.q.t > 0.03).sort((a, b) => a.q.z - b.q.z)) spine(q);
  // A woody stem, with the dried remains of the calyx round its foot.
  const [tx, ty] = shape.at(0.0, 0);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    const sw = Math.max(art.u(7), rx * 0.13);
    for (const lean of [-62, 58, -18, 22]) {
      const [px, py] = rotatePoint([tx, ty + art.u(2) - sw * 0.75], tx, ty + art.u(2), lean);
      const sepal = `M ${tx - sw * 0.3} ${ty + art.u(2.5)} Q ${(tx + px) / 2 - sw * 0.1} ${(ty + py) / 2} ${px} ${py} Q ${(tx + px) / 2 + sw * 0.25} ${(ty + py) / 2 + sw * 0.1} ${tx + sw * 0.3} ${ty + art.u(2.5)} Z`;
      art.fill(sepal, '#7A6238');
      art.ink(sepal, { width: 1.1, double: false, roughness: 0.4, wobblePx: 0.5 });
    }
    stem(art, tx, ty + art.u(3), ry * 0.11, sw, '#6A5A34', 0.1);
  });
}

// ---------- Marang: a round green-yellow fruit in a coat of soft, blunt spines ----------

const MARANG = {
  skin: '#5C7D2A',
  shadow: '#3B5A1E',
  lit: '#A9B94A',
  spine: '#B4C850',
  ripe: '#D8D25A',
  spineLit: '#E6E58A',
  spineDark: '#5C7E2C',
  bounce: '#CFDD86',
  tip: '#F1EBA2',
  brown: '#9C7A3C',
  edge: '#40561E',
};

export function marang(art, { cx, cy, L, W }) {
  const angle = 6;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.sqrt(t * (1 - t)) * (1 + 0.05 * Math.sin(t * Math.PI)), { n: 28, angle, seed: 'marang', wobble: 0.01 });
  const place = skinOf(shape, L, angle);
  const len = Math.max(Math.min(rx, ry) * 0.11, art.u(6));
  const base = art.u(4.2);
  const rnd = random('marang-lean');
  // Ripening in patches: these spines are yellower than the rest.
  const patches = [
    [0.4, -0.42, 0.42],
    [-0.45, 0.4, 0.38],
    [0.25, 0.62, 0.3],
  ];
  const ripeness = (x, y) =>
    Math.max(...patches.map(([u, v, r]) => Math.exp(-(((x - cx - u * rx) / (r * rx)) ** 2) - ((y - cy - v * ry) / (r * ry)) ** 2)));
  /**
   * One soft, blunt spine: broad where it grows out of the skin (its round
   * foot foreshortened like the skin there), narrowing to a rounded tip, and
   * bending a little to one side so the coat looks soft rather than combed
   * out from the middle. Seen end-on it is just a round knob. Darker on the
   * shadow side, and inked darker toward the rim, where spines make the edge.
   */
  const spine = (q) => {
    const h = len * (0.85 + rnd() * 0.3);
    // A random way to lean, along the skin.
    const a = rnd() * Math.PI * 2;
    const dot = Math.cos(a) * q.nx + Math.sin(a) * q.ny;
    const tx = Math.cos(a) - dot * q.nx;
    const ty = Math.sin(a) - dot * q.ny;
    const tl = Math.hypot(tx, ty, dot * q.nz) || 1;
    const lean = 0.2 + rnd() * 0.3;
    const pt = (f) => [q.x + (q.nx * f + (tx / tl) * lean * f * f) * h, q.y + (q.ny * f + (ty / tl) * lean * f * f) * h];
    // The foot: a circle lying on the skin, squashed along the way the skin turns from us.
    const rho = Math.hypot(q.nx, q.ny);
    const [ex, ey] = rho < 1e-6 ? [1, 0] : [q.nx / rho, q.ny / rho];
    const ring = (x, y, r, squash = 1, n = 10) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        out.push([x - ey * Math.cos(t) * r + ex * Math.sin(t) * r * squash, y + ex * Math.cos(t) * r + ey * Math.sin(t) * r * squash]);
      }
      return out;
    };
    const tip = pt(1);
    const outline = polygon(hull([...ring(q.x, q.y, base / 2, Math.max(0.15, Math.abs(q.nz))), ...ring(...pt(0.5), base * 0.38, 1, 8), ...ring(...tip, base * 0.27, 1, 10)]));
    const tone = smoothstep(-0.55, 0.75, q.lit);
    const hue = mix(MARANG.spine, MARANG.ripe, ripeness(q.x, q.y) * (0.75 + rnd() * 0.25));
    let color = tone > 0.75 ? mix(hue, MARANG.spineLit, (tone - 0.75) * 3) : mix(MARANG.spineDark, hue, tone / 0.75);
    // Light bounced up from the palm catches the spines low on the shadowed rim.
    const bounce = smoothstep(0.35, 0.9, q.nx * 0.55 + q.ny * 0.85) * smoothstep(0.6, 0.1, q.nz);
    if (bounce > 0) color = mix(color, MARANG.bounce, bounce * 0.4);
    art.fill(outline, color, { roughness: 0 });
    // Soft outlines on the face, firmer toward the rim where the spines make the edge.
    const rim = smoothstep(0.5, 0.05, q.nz);
    art.ink(outline, { width: 0.95 + 0.2 * rim, color: mix(MARANG.edge, INK, rim), double: false, roughness: 0.3, wobblePx: 0.35, opacity: 0.68 + 0.27 * rim });
    // Its blunt tip catches the light; here and there one has dried brown.
    const dry = rnd() < 0.06;
    art.dots([[tip[0] - base * 0.08, tip[1] - base * 0.1]], base * 0.13, dry ? MARANG.brown : MARANG.tip, { opacity: dry ? 0.8 : 0.1 + 0.75 * tone });
  };
  const points = spherePoints(2300, { seed: 'marang-spines', jitter: 0.22, tilt: 0.4 }).map(place);
  for (const q of points.filter((q) => q.z < 0 && q.nz > -0.5).sort((a, b) => a.z - b.z)) spine(q);
  shadedBody(art, shape.d, { fill: MARANG.skin, shadow: MARANG.shadow, lit: MARANG.lit, cx, cy, rx, ry, angle, hatchShadow: false });
  for (const q of points.filter((q) => q.z >= 0).sort((a, b) => a.z - b.z)) spine(q);
  // The shadow over the coat, in a soft wide step and a firmer one.
  halfTone(art, shape.d, MARANG.shadow, { cx, cy, rx: rx * 1.05, ry: ry * 1.05, angle, opacity: 0.12 });
  shadowOver(art, shape.d, MARANG.shadow, { cx, cy, rx: rx * 1.05, ry: ry * 1.05, angle, opacity: 0.26 });
  art.highlight(smoothOpen([shape.at(0.56, -0.72), shape.at(0.38, -0.74), shape.at(0.22, -0.56)]), { opacity: 0.22, widthPx: 4 });
  // A thick stalk, its woody collar half hidden in the spines.
  const [sx, sy] = shape.at(0.0, 0);
  art.transformed(`rotate(${angle} ${sx} ${sy})`, () => {
    const sw = Math.max(art.u(7), rx * 0.11);
    const collar = ellipse(sx, sy - len * 0.45, sw * 0.95, sw * 0.36);
    art.fill(collar, '#7E6A3A');
    art.ink(collar, { width: 1.3, double: false });
    stem(art, sx, sy - len * 0.5, ry * 0.12, sw, '#6E5E34', 0.12);
  });
}

// ---------- Index ----------

export const DRAWINGS = {
  'hibiscus pollen grain': hibiscusPollen,
  atemoya,
  'mamey sapote': mameySapote,
  breadfruit,
  soursop,
  marang,
};

export const SIZES = {
  'hibiscus pollen grain': { lengthCm: 0.015, widthCm: 0.015 },
  atemoya: { lengthCm: 10.5, widthCm: 10 },
  'mamey sapote': { lengthCm: 14, widthCm: 9.5 },
  breadfruit: { lengthCm: 14, widthCm: 11 },
  soursop: { lengthCm: 17, widthCm: 10.5 },
  marang: { lengthCm: 16, widthCm: 13 },
};
