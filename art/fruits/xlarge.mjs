// Fruit drawings (xlarge). Each entry in DRAWINGS is keyed by the fruit's name
// in content/sizes/weeks.json and draws it at true size. See exemplars.mjs for
// the conventions and the house style.
//
// Same order as the exemplars: the body (cast shadow, color, shading), surface
// detail, the ink outline, a highlight on the upper left, then stems, leaves,
// caps and tendrils with their own fill and ink.
//
// These are big fruits, seen close, so each carries one more level of detail:
// fine texture under the main pattern, a soft half-tone and core in the
// shadow, a thin rim of light bounced back from the palm along the shadowed
// edge, and small true features (scars, pores, specks, color patches).

import { INK, ellipse, oval, ovalPoints, random, rotatePoint, shade, smoothClosed, smoothOpen, vivid } from '../kit.mjs';
import { stem } from './exemplars.mjs';

// ---------- Shared helpers (after medium.mjs) ----------

const smoothstep = (a, b, t) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const rad = (deg) => (deg * Math.PI) / 180;

/** Where the light comes from, as a direction on the page (up and to the left). */
const LIGHT = [-0.6, -0.8];

/** An oval turned by `angle` (deg) about its own centre. */
function turnedOval(x, y, rx, ry, angle = 0) {
  if (!angle) return ellipse(x, y, rx, ry);
  return smoothClosed(ovalPoints(x, y, rx, ry, { points: 24, wobble: 0, rotate: angle }));
}

/** Draws everything inside `draw` at one shared opacity, so overlaps don't darken. */
function faded(art, opacity, draw) {
  const before = art.parts.length;
  draw();
  const inner = art.parts.splice(before);
  art.raw(`<g opacity="${opacity}">${inner.join('')}</g>`);
}

/**
 * A thin rim of light bounced back from the palm, just inside the shadowed
 * edge: `pts` run along that edge. It tapers at both ends. Draw it clipped to
 * the fruit, so only the inner half of the stroke shows.
 */
function rimLight(art, pts, color, { widthPx = 6, opacity = 0.55 } = {}) {
  const n = pts.length;
  const soft = { double: false, roughness: 0.4, wobblePx: 0.6, color: vivid(color) };
  faded(art, opacity, () => {
    art.ink(smoothOpen(pts), { ...soft, width: widthPx * 0.55 });
    art.ink(smoothOpen(pts.slice(Math.floor(n * 0.2), Math.ceil(n * 0.8))), { ...soft, width: widthPx });
  });
}

/**
 * A fruit body: art.body's cast shadow and base color, then its shading
 * clipped to the fruit (so the lit patch never spills onto the hand) and
 * turned with a tilted fruit. The shadow comes in three soft steps (a faint
 * half-tone where the form starts to turn, the shadow, a deeper core), and
 * `rim` (points along the shadowed edge) adds bounced light there.
 * `beneath` draws color and texture that the shading should fall across;
 * `softLit` lays the lit area down in two lighter steps. The ink outline is
 * left to the caller, after the surface detail.
 */
function shadedBody(art, d, { fill, shadow = shade(fill, -0.22), lit = shade(fill, 0.18), cx, cy, rx, ry, angle = 0, hatchShadow = true, softLit = false, rim = null, rimColor = lit, beneath = null }) {
  art.body(d, { fill, outline: false });
  const ov = (dx, dy, a, b) => {
    const [x, y] = rotatePoint([cx + dx, cy + dy], cx, cy, angle);
    return turnedOval(x, y, a, b, angle);
  };
  art.clipped(d, () => {
    if (beneath) beneath();
    art.shadowFill(d, shadow, { except: ov(-rx * 0.3, -ry * 0.32, rx * 0.76, ry * 0.74), opacity: 0.14 });
    art.shadowFill(d, shadow, { except: ov(-rx * 0.2, -ry * 0.22, rx * 0.86, ry * 0.84), opacity: 0.38 });
    art.shadowFill(d, shadow, { except: ov(-rx * 0.13, -ry * 0.15, rx * 0.93, ry * 0.91), opacity: 0.16 });
    if (hatchShadow) art.hatch(d, shade(shadow, -0.2), { except: ov(-rx * 0.08, -ry * 0.1, rx * 0.95, ry * 0.93), opacity: 0.4, angle: -50 });
    if (softLit) {
      art.fill(ov(-rx * 0.3, -ry * 0.32, rx * 0.48, ry * 0.42), lit, { opacity: 0.35 });
      art.fill(ov(-rx * 0.35, -ry * 0.37, rx * 0.32, ry * 0.27), lit, { opacity: 0.4 });
    } else {
      art.fill(ov(-rx * 0.32, -ry * 0.34, rx * 0.42, ry * 0.36), lit, { opacity: 0.65 });
    }
    if (rim) rimLight(art, rim, rimColor);
  });
}

/**
 * A fruit outline from its width profile: long axis vertical, then turned by
 * `angle` (deg) about (cx, cy).
 *   hw(t)   half-width at t (0 = top, 1 = bottom), any scale: it is normalized
 *           so the widest point is W / 2. It should fall to 0 at both ends.
 *   bend(t) sideways drift of the axis at t, as a fraction of W / 2.
 * `local(t, s)` is a point on the visible face before turning, with s = -1 … 1
 * across (the sine of the angle around the axis, so detail bunches up toward
 * the edges as on a real fruit); `at(t, s)` is the same point turned.
 * `rim(t0)` runs down the shadowed (right) edge and round the bottom, for
 * the bounced light.
 */
function profileShape(cx, cy, L, W, hw, { n = 24, bend = () => 0, angle = 0, wobble = 0.012, seed = 'shape', topDip = 0 } = {}) {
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
    right.push([ax + half(t) * (1 + (rnd() * 2 - 1) * wobble), ay]);
    left.push([ax - half(t) * (1 + (rnd() * 2 - 1) * wobble), ay]);
  }
  const top = axis(0);
  top[1] += topDip * L;
  const pts = [top, ...right, axis(1), ...left.reverse()].map(turn);
  const local = (t, s, dy = 0) => {
    const [ax, ay] = axis(t);
    return [ax + s * half(t), ay + dy];
  };
  /** A line running the length of the fruit at a fixed angle around it (deg). */
  const meridian = (theta, t0 = 0.02, t1 = 0.98, steps = 18) => {
    const s = Math.sin(rad(Math.max(-90, Math.min(90, theta))));
    const out = [];
    for (let i = 0; i <= steps; i++) out.push(local(t0 + ((t1 - t0) * i) / steps, s));
    return out;
  };
  const rim = (t0 = 0.3) => [...meridian(89, t0, 0.95, 16), local(0.985, 0.55), local(0.997, 0)].map(turn);
  return { d: smoothClosed(pts), half, axis, turn, local, meridian, rim, at: (t, s, dy = 0) => turn(local(t, s, dy)) };
}

/** The strip of skin between two meridians (deg), as a closed path. */
function band(shape, a, b, t0 = 0.03, t1 = 0.97, steps = 16) {
  return smoothClosed([...shape.meridian(a, t0, t1, steps), ...shape.meridian(b, t0, t1, steps).reverse()].map(shape.turn));
}

/** Seeded spots spread over the visible face of a profile shape: [x, y, t, s]. */
function scatter(shape, count, seed, { t0 = 0.03, t1 = 0.97, theta = 78 } = {}) {
  const rnd = random(seed);
  let maxHalf = 0;
  for (let i = 0; i <= 60; i++) maxHalf = Math.max(maxHalf, shape.half(t0 + ((t1 - t0) * i) / 60));
  const out = [];
  for (let guard = 0; out.length < count && guard < count * 40; guard++) {
    const t = t0 + rnd() * (t1 - t0);
    if (rnd() * maxHalf > shape.half(t)) continue; // fewer where the fruit is narrow
    const s = Math.sin(rad((rnd() * 2 - 1) * theta));
    out.push([...shape.at(t, s), t, s]);
  }
  return out;
}

/** A soft patch of color: nested faint ovals, so its edge fades out. */
function blush(art, x, y, rx, ry, color, { opacity = 0.14, steps = 6, angle = 0, inner = 0.3 } = {}) {
  for (let i = 0; i < steps; i++) {
    const f = 1 - (i / Math.max(1, steps - 1)) * (1 - inner);
    art.fill(turnedOval(x, y, rx * f, ry * f, angle), color, { opacity });
  }
}

/** Groups dot specs ({ p, r }) by radius, rounded to quarter pixels, so same-sized dots share a group. */
function bySize(art, list) {
  const step = art.u(0.25);
  const groups = new Map();
  for (const { p, r } of list) {
    const key = Math.max(1, Math.round(r / step));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  return [...groups].map(([key, pts]) => [key * step, pts]);
}

/** Little pits (oil glands, pores): a dark dot, its far wall catching the light to the lower right. */
function pits(art, list, { dark, light, darkOpacity = 0.4, lightOpacity = 0.5 }) {
  const groups = bySize(art, list);
  for (const [r, pts] of groups) art.dots(pts.map(([x, y]) => [x + r * 0.55, y + r * 0.6]), r * 0.85, light, { opacity: lightOpacity });
  for (const [r, pts] of groups) art.dots(pts, r, dark, { opacity: darkOpacity });
}

/** A highlight through points given as [t, s] on a profile shape. */
function gleam(art, shape, ts, options = {}) {
  art.highlight(smoothOpen(ts.map(([t, s]) => shape.at(t, s))), options);
}

/** The shadow a leaf, cap or stalk casts, down and to the right like the fruit's own. */
function castShadow(art, d, opacity = 0.16) {
  art.transformed(`translate(${art.u(4)} ${art.u(6)})`, () => art.fill(d, INK, { opacity }));
}

/**
 * An inked stroke that thins toward its end, in a few pieces: the ink edge
 * first, then the color inside it. Widths in display pixels.
 */
function taperedStroke(art, pts, { widthPx, color, pieces = 3, thin = 0.45 }) {
  const soft = { double: false, roughness: 0.4, wobblePx: 0.5 };
  const n = pts.length - 1;
  const cuts = [];
  for (let k = 0; k <= pieces; k++) cuts.push(Math.round(n * (1 - (1 - k / pieces) ** 1.4)));
  const segs = [];
  for (let k = 0; k < pieces; k++) {
    const seg = pts.slice(cuts[k], Math.max(cuts[k + 1], cuts[k] + 1) + 1);
    if (seg.length > 1) segs.push({ seg, w: widthPx * (1 - (thin * k) / Math.max(1, pieces - 1)) });
  }
  for (const { seg, w } of segs) art.ink(smoothOpen(seg), { ...soft, width: w + 1.7, color: INK });
  for (const { seg, w } of segs) art.ink(smoothOpen(seg), { ...soft, width: w, color: vivid(color) });
  // A lighter line down the lit side keeps it round.
  for (const { seg, w } of segs.slice(0, -1)) art.ink(smoothOpen(seg.map(([x, y]) => [x - art.u(w * 0.22), y - art.u(w * 0.22)])), { ...soft, width: w * 0.35, color: vivid(shade(color, 0.45)), opacity: 0.8 });
}

/**
 * A curling tendril from (x, y): it sets off heading `dir` (deg, 0 = right,
 * 90 = down), runs nearly straight, then coils tighter and tighter toward its
 * tip. `curl` sets which way it coils (1 clockwise, -1 counter-clockwise).
 */
function tendril(art, x, y, dir, len, { turns = 1.8, curl = 1, color = '#8DAE4E', widthPx = 2.2, steps = 140 } = {}) {
  const pts = [[x, y]];
  let a = rad(dir);
  let px = x;
  let py = y;
  const p = 2.4;
  const K = (turns * Math.PI * 2 * (p + 1)) / len;
  const ds = len / steps;
  for (let i = 1; i <= steps; i++) {
    a += curl * K * (i / steps) ** p * ds;
    px += Math.cos(a) * ds;
    py += Math.sin(a) * ds;
    pts.push([px, py]);
  }
  taperedStroke(art, pts, { widthPx, color });
  return pts;
}

/**
 * A woody stalk along a centre line (points from its base to its cut tip),
 * `w0` wide at the base and `w1` at the tip: a cast shadow, the side away
 * from the light hatched, a lit stripe, a few bark lines, and a pale cut end.
 */
function woodyStalk(art, pts, w0, w1, { color = '#7A5C36', cutColor = '#C8A672', bark = 2, shadow = 0.14 } = {}) {
  const n = pts.length;
  const sideA = [];
  const sideB = [];
  const mid = [];
  const tangents = [];
  const widthAt = (i) => (w0 + ((w1 - w0) * i) / (n - 1)) / 2;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[Math.max(0, i - 1)];
    const [qx, qy] = pts[Math.min(n - 1, i + 1)];
    const l = Math.hypot(qx - px, qy - py) || 1;
    const [ux, uy] = [(qx - px) / l, (qy - py) / l];
    const w = widthAt(i);
    const [x, y] = pts[i];
    sideA.push([x - uy * w, y + ux * w]);
    sideB.push([x + uy * w, y - ux * w]);
    mid.push([x - uy * w * 0.1, y + ux * w * 0.1]);
    tangents.push([ux, uy]);
  }
  const d = smoothClosed([...sideA, ...sideB.slice().reverse()], 0.9);
  // The half turned away from the light (down and to the right) is the one to hatch.
  const halfA = smoothClosed([...sideA, ...mid.slice().reverse()], 0.9);
  const halfB = smoothClosed([...mid, ...sideB.slice().reverse()], 0.9);
  const lean = (side) => side.reduce((s, [x, y]) => s + x + y, 0);
  const darkA = lean(sideA) > lean(sideB);
  const along = (f) =>
    pts.slice(0, -1).map(([x, y], i) => {
      const [ux, uy] = tangents[i];
      return [x - uy * widthAt(i) * f, y + ux * widthAt(i) * f];
    });
  if (shadow) castShadow(art, d, shadow);
  art.fill(d, color);
  art.clipped(d, () => {
    art.fill(darkA ? halfA : halfB, shade(color, -0.3), { opacity: 0.35 });
    art.hatch(darkA ? halfA : halfB, shade(color, -0.5), { angle: -45, gapPx: 2.8, opacity: 0.45 });
    if (pts.length > 2) art.ink(smoothOpen(along(darkA ? -0.45 : 0.45)), { width: 1.6, color: vivid(shade(color, 0.4)), double: false, opacity: 0.7 });
  });
  for (let k = 0; k < bark; k++) {
    const f = bark === 1 ? 0.1 : -0.3 + (0.6 * k) / (bark - 1);
    if (pts.length > 2) art.ink(smoothOpen(along(f)), { width: 1, color: vivid(shade(color, -0.55)), double: false, opacity: 0.45 });
  }
  art.ink(d, { width: 1.8 });
  const [ex, ey] = pts[n - 1];
  const [ux, uy] = tangents[n - 1];
  const cutAngle = (Math.atan2(ux, -uy) * 180) / Math.PI;
  const cut = turnedOval(ex, ey, w1 / 2, w1 * 0.2, cutAngle);
  art.fill(cut, cutColor);
  // Growth rings on the cut.
  art.ink(turnedOval(ex, ey, w1 * 0.24, w1 * 0.09, cutAngle), { width: 0.9, color: vivid(shade(cutColor, -0.35)), double: false, opacity: 0.6 });
  art.ink(cut, { width: 1.3 });
  return d;
}

// ---------- Pomelo: a big pale citrus with a rounded point, a glossy leaf ----------

/**
 * A glossy citrus leaf on a short winged stalk: base at (x, y), pointing at
 * `angle` (deg, 0 = up, clockwise), `len` long (mm) with its stalk. The half
 * turned toward the light is lighter and carries a gleam.
 */
function citrusLeaf(art, x, y, angle, len, { dark = '#3E8A3A', lit = '#74B656', bend = 0.05 } = {}) {
  const stalk = len * 0.17;
  const hw = (len - stalk) * 0.25;
  // Leaf-local: u across (+ to the right of the midrib), v along, 0 at the base and 1 at the tip.
  const put = (u, v) => rotatePoint([x + u + Math.sin(v * Math.PI) * bend * len, y - v * len], x, y, angle);
  const b0 = stalk / len;
  const along = (f) => b0 + (1 - b0) * f;
  const prof = [
    [0, 0],
    [0.07, 0.5],
    [0.22, 0.86],
    [0.42, 1],
    [0.62, 0.93],
    [0.8, 0.68],
    [0.93, 0.34],
    [1, 0],
  ];
  const right = prof.map(([f, w]) => put(w * hw, along(f)));
  const left = prof.slice(1, -1).reverse().map(([f, w]) => put(-w * hw * 0.96, along(f)));
  const blade = smoothClosed([...right, ...left]);
  const litHalf = smoothClosed([...prof.map(([f]) => put(0, along(f))), ...left]);
  const darkHalf = smoothClosed([...right, ...prof.slice(1, -1).reverse().map(([f]) => put(0, along(f)))]);
  // The winged stalk, a little heart-shaped flap below the blade.
  const wingProf = [
    [0, 0.05],
    [0.35, 0.16],
    [0.72, 0.3],
    [0.95, 0.14],
  ];
  const wing = smoothClosed([...wingProf.map(([f, w]) => put(w * hw, b0 * f)), ...wingProf.slice().reverse().map(([f, w]) => put(-w * hw, b0 * f))]);
  castShadow(art, `${blade} ${wing}`, 0.14);
  art.fill(wing, dark);
  art.ink(wing, { width: 1.5 });
  art.fill(blade, dark);
  const vein = vivid('#D6EAA8');
  art.clipped(blade, () => {
    art.fill(litHalf, lit, { opacity: 0.85 });
    art.hatch(darkHalf, '#24501F', { angle: angle + 50, gapPx: 3.2, opacity: 0.3 });
    // A paler band along the leaf margin, where the blade curls toward the light.
    art.ink(smoothOpen(left), { width: 3, color: vivid(shade(lit, 0.3)), double: false, opacity: 0.4 });
  });
  // Midrib and side veins, paler than the blade, with a few finer veinlets.
  art.ink(smoothOpen([put(0, 0.02), put(0, b0), put(0, along(0.5)), put(0, along(0.94))]), { width: 1.4, color: vein, double: false, opacity: 0.9 });
  for (const f of [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.83]) {
    for (const side of [-1, 1]) {
      const w = Math.sin(Math.PI * Math.min(0.95, f + 0.12)) * 0.75;
      art.ink(smoothOpen([put(0, along(f)), put(side * hw * w * 0.55, along(f + 0.06)), put(side * hw * w, along(f + 0.1))]), {
        width: 0.9,
        color: vein,
        double: false,
        opacity: side < 0 ? 0.55 : 0.32,
      });
    }
  }
  // The gleam that makes it glossy.
  art.highlight(smoothOpen([put(-hw * 0.38, along(0.18)), put(-hw * 0.52, along(0.4)), put(-hw * 0.42, along(0.64))]), { widthPx: 2.6, opacity: 0.85 });
  art.highlight(smoothOpen([put(-hw * 0.3, along(0.72)), put(-hw * 0.24, along(0.8))]), { widthPx: 2, opacity: 0.6 });
  art.ink(blade, { width: 1.8 });
}

export function pomelo(art, { cx, cy, L, W }) {
  const angle = 6;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.58) * Math.pow(1 - t, 0.42), { n: 28, angle, seed: 'pomelo', wobble: 0.01 });
  shadedBody(art, shape.d, {
    fill: '#DCE285',
    shadow: '#9EB044',
    lit: '#FBFAD6',
    cx,
    cy: cy + ry * 0.08,
    rx,
    ry: ry * 0.94,
    angle,
    rim: shape.rim(0.3),
    rimColor: '#F2F4B8',
    beneath: () => {
      // Natural color: greener toward the neck and down the shaded flank, a sunny yellow flush on the cheek.
      blush(art, ...shape.at(0.1, 0.05), rx * 0.6, ry * 0.42, '#A8C858', { opacity: 0.13, angle });
      blush(art, ...shape.at(0.55, -0.3), rx * 0.75, ry * 0.5, '#F6E57A', { opacity: 0.13, angle });
      blush(art, ...shape.at(0.72, 0.6), rx * 0.45, ry * 0.32, '#B4CC5E', { opacity: 0.1, angle });
      // The peel's fine pores, then the larger oil glands, each a little pit
      // whose far wall catches the light.
      art.dots(
        scatter(shape, 2600, 'pomelo-pores', { t0: 0.03, t1: 0.985, theta: 86 }).map(([x, y]) => [x, y]),
        art.u(0.38),
        '#8A9A36',
        { opacity: 0.22 },
      );
      const rnd = random('pomelo-gland-size');
      const list = scatter(shape, 1300, 'pomelo-glands', { t0: 0.03, t1: 0.985, theta: 85 }).map(([x, y, , s]) => ({ p: [x, y], r: art.u(0.5 + rnd() * 0.55) * Math.sqrt(1 - s * s * 0.6) }));
      pits(art, list, { dark: '#74842E', light: '#FFFDE6', darkOpacity: 0.32, lightOpacity: 0.55 });
      // A couple of tiny healed scratches, as real peel has.
      for (const [t, s, a] of [
        [0.66, 0.28, 30],
        [0.4, 0.58, -20],
      ]) {
        const [x, y] = shape.at(t, s);
        const [dx, dy] = [Math.cos(rad(a)) * art.u(5), Math.sin(rad(a)) * art.u(5)];
        art.ink(`M ${x - dx} ${y - dy} Q ${x + dy * 0.3} ${y - dx * 0.3} ${x + dx} ${y + dy}`, { width: 1.1, color: vivid('#B0A050'), double: false, opacity: 0.55 });
      }
      // Soft creases radiating from the stem end, as the thick peel gathers there.
      for (const s of [-0.62, -0.36, -0.12, 0.12, 0.38, 0.64]) {
        const crease = [shape.local(0.018, s * 0.3), shape.local(0.05, s * 0.75), shape.local(0.09 + Math.abs(s) * 0.02, s * 0.98)].map(shape.turn);
        art.ink(smoothOpen(crease), { width: 1.1, color: vivid('#6E8A2C'), double: false, opacity: 0.45 });
        art.ink(smoothOpen(crease.map(([x, y]) => [x - art.u(1.3), y + art.u(0.4)])), { width: 1.1, color: '#FFFFFF', double: false, opacity: 0.45 });
      }
    },
  });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.62, -0.8],
    [0.44, -0.8],
    [0.27, -0.62],
  ], { opacity: 0.8 });
  // The peel is a little glossy: a sprinkle of glints where the light is strongest.
  const grnd = random('pomelo-glints');
  const glints = [];
  for (let i = 0; i < 26; i++) glints.push(shape.at(0.24 + grnd() * 0.28, -0.72 + grnd() * 0.42));
  art.dots(glints, art.u(0.8), '#FFFFFF', { opacity: 0.7 });
  // The stem end: a flat green calyx, a woody twig, and one glossy leaf.
  const [tx, ty] = shape.at(0.004, 0);
  const R = Math.max(rx * 0.17, art.u(10));
  const star = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + 0.3;
    const r = i % 2 === 0 ? R : R * 0.52;
    star.push([tx + Math.cos(a) * r, ty + R * 0.3 + Math.sin(a) * r * 0.48]);
  }
  const calyx = smoothClosed(star, 0.5);
  castShadow(art, calyx, 0.12);
  art.fill(calyx, '#8AAE44');
  art.hatch(calyx, '#3F5A22', { angle: -50, gapPx: 2.6, opacity: 0.4, except: ellipse(tx - R * 0.3, ty + R * 0.1, R * 0.75, R * 0.32) });
  art.ink(calyx, { width: 1.5 });
  const sw = Math.max(art.u(5), rx * 0.07);
  const twig = [
    [tx, ty + R * 0.3],
    [tx - sw * 0.2, ty - ry * 0.1],
    [tx - sw * 0.7, ty - ry * 0.2],
    [tx - sw * 0.9, ty - ry * 0.28],
  ];
  // The leaf's stalk tucks in behind the twig.
  citrusLeaf(art, twig[2][0], twig[2][1], 74, L * 0.56, { bend: 0.08 });
  woodyStalk(art, twig, sw, sw * 0.8, { color: '#7E703C', cutColor: '#D6C68C', bark: 1 });
}

// ---------- Cantaloupe: a round melon under a raised tan net ----------

/**
 * The net of a sphere: the edges of a geodesic polyhedron's dual (hexagons
 * and twelve pentagons) on the unit sphere, each corner nudged a little so the
 * cells are irregular. Returns [a, b] pairs of 3D points.
 */
function sphereNet(freq, { jitter = 0.3, seed = 'net' } = {}) {
  const g = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const norm = (p) => {
    const l = Math.hypot(p[0], p[1], p[2]);
    return [p[0] / l, p[1] / l, p[2] / l];
  };
  const verts = [];
  const index = new Map();
  const vid = (p) => {
    const q = norm(p);
    const key = q.map((c) => c.toFixed(5)).join(',');
    if (!index.has(key)) {
      index.set(key, verts.length);
      verts.push(q);
    }
    return index.get(key);
  };
  const tris = [];
  for (const [a, b, c] of F) {
    const [A, B, C] = [V[a], V[b], V[c]];
    const P = (i, j) => [0, 1, 2].map((k) => A[k] + ((B[k] - A[k]) * i) / freq + ((C[k] - A[k]) * j) / freq);
    for (let i = 0; i < freq; i++) {
      for (let j = 0; j < freq - i; j++) {
        tris.push([vid(P(i, j)), vid(P(i + 1, j)), vid(P(i, j + 1))]);
        if (i + j < freq - 1) tris.push([vid(P(i + 1, j)), vid(P(i + 1, j + 1)), vid(P(i, j + 1))]);
      }
    }
  }
  const rnd = random(seed);
  const step = (1.05 / freq) * jitter;
  const corners = tris.map(([a, b, c]) => norm([0, 1, 2].map((k) => verts[a][k] + verts[b][k] + verts[c][k] + (rnd() - 0.5) * step * 3)));
  const shared = new Map();
  tris.forEach((tri, ti) => {
    for (let e = 0; e < 3; e++) {
      const a = tri[e];
      const b = tri[(e + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!shared.has(key)) shared.set(key, []);
      shared.get(key).push(ti);
    }
  });
  const edges = [];
  for (const ts of shared.values()) if (ts.length === 2) edges.push([corners[ts[0]], corners[ts[1]]]);
  return edges;
}

export function cantaloupe(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  // A ball with its stem end up: we look down on it a little (e) and it leans
  // a touch to the right (roll), so the stem scar shows near the top.
  const e = rad(26);
  const roll = rad(9);
  const view = ([x, y, z]) => {
    const y1 = y * Math.cos(e) - z * Math.sin(e);
    const z1 = y * Math.sin(e) + z * Math.cos(e);
    const x2 = x * Math.cos(roll) + y1 * Math.sin(roll);
    const y2 = -x * Math.sin(roll) + y1 * Math.cos(roll);
    return { x: cx + x2 * rx, y: cy - y2 * ry, z: z1 };
  };
  const d = oval(cx, cy, rx, ry, { points: 22, wobble: 0.008, seed: 'cantaloupe' });
  // Ten shallow grooves (sutures) run from the stem to the blossom end.
  const sutures = [];
  for (let i = 0; i < 10; i++) sutures.push(rad(-14 + i * 36));
  const offSuture = (lon, lat) => Math.min(...sutures.map((s) => Math.abs(Math.atan2(Math.sin(lon - s), Math.cos(lon - s))))) * Math.cos(lat);
  // The net, turned at random so no cell lines up with the stem.
  const spin = ([x, y, z]) => {
    const [a, b] = [0.7, 0.35];
    const x1 = x * Math.cos(a) + z * Math.sin(a);
    const z1 = -x * Math.sin(a) + z * Math.cos(a);
    return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)];
  };
  const latOf = (m) => Math.asin(m[1] / Math.hypot(...m));
  const netEdges = (freq, seed, { drop, bowBy, keep }) => {
    const rnd = random(seed);
    const out = [];
    for (const [a, b] of sphereNet(freq, { jitter: 0.44, seed })) {
      const A = spin(a);
      const B = spin(b);
      const pa = view(A);
      const pb = view(B);
      const r = rnd();
      const bow = (rnd() * 2 - 1) * bowBy;
      const heavy = rnd();
      if (pa.z < -0.03 || pb.z < -0.03 || r < drop) continue;
      const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
      if (!keep(m, r)) continue;
      const mx = (pa.x + pb.x) / 2 - (pb.y - pa.y) * bow;
      const my = (pa.y + pb.y) / 2 + (pb.x - pa.x) * bow;
      out.push({ edge: [pa, [mx, my], pb], z: Math.min(pa.z, pb.z), heavy });
    }
    return out;
  };
  // The net thins along the grooves and stops short of the stem scar.
  const main = netEdges(9, 'cantaloupe-net', {
    drop: 0.035,
    bowBy: 0.3,
    keep: (m, r) => latOf(m) < rad(78) && !(offSuture(Math.atan2(m[0], m[2]), latOf(m)) < 0.05 && r < 0.85),
  });
  // A finer, lacier net in the cells between.
  const lace = netEdges(17, 'cantaloupe-lace', { drop: 0.55, bowBy: 0.35, keep: (m) => latOf(m) < rad(74) });
  const netPath = (list, dx = 0, dy = 0) => list.map(({ edge: [a, [mx, my], b] }) => `M ${a.x + dx} ${a.y + dy} Q ${mx + dx} ${my + dy} ${b.x + dx} ${b.y + dy}`).join(' ');
  const rim = main.filter((m) => m.z < 0.4);
  const front = main.filter((m) => m.z >= 0.4);
  const groups = [
    [rim, 2],
    [front.filter((m) => m.heavy >= 0.4), 2.2],
    [front.filter((m) => m.heavy < 0.4), 3],
  ];
  const pole = view([0, 1, 0]);
  const rs = Math.max(rx * 0.12, art.u(8));
  const squash = Math.sin(e);
  const rollDeg = (roll * 180) / Math.PI;
  const NET = vivid('#EAD9AA');
  const UNDER = vivid('#7C6236');
  const rimPts = [];
  for (let a = -30; a <= 118; a += 8) rimPts.push([cx + Math.cos(rad(a)) * rx * 0.995, cy + Math.sin(rad(a)) * ry * 0.995]);
  shadedBody(art, d, {
    fill: '#D0BC6A',
    shadow: '#8E8236',
    lit: '#F8EDBC',
    cx,
    cy,
    rx,
    ry,
    softLit: true,
    rim: rimPts,
    rimColor: '#EDE2A6',
    beneath: () => {
      // Greenish-orange skin: mottled fresh green and warm gold between the net.
      blush(art, cx - rx * 0.35, cy + ry * 0.35, rx * 0.7, ry * 0.6, '#A2B456', { opacity: 0.16 });
      blush(art, cx + rx * 0.3, cy - ry * 0.25, rx * 0.75, ry * 0.65, '#EAA450', { opacity: 0.16 });
      blush(art, cx + rx * 0.35, cy + ry * 0.5, rx * 0.5, ry * 0.4, '#E6A04E', { opacity: 0.1 });
      blush(art, cx - rx * 0.45, cy - ry * 0.3, rx * 0.35, ry * 0.3, '#B9C462', { opacity: 0.1 });
      // The grooves: a greener band with a fine crease down the middle.
      for (const lon of sutures) {
        const runs = [[]];
        for (let lat = 78; lat >= -88; lat -= 6) {
          const c = Math.cos(rad(lat));
          const p = view([c * Math.sin(lon), Math.sin(rad(lat)), c * Math.cos(lon)]);
          if (p.z > 0.02) runs[runs.length - 1].push([p.x, p.y]);
          else if (runs[runs.length - 1].length) runs.push([]);
        }
        for (const run of runs.filter((r) => r.length > 2)) {
          art.ink(smoothOpen(run), { width: 5, color: vivid('#98AE52'), double: false, roughness: 0.5, opacity: 0.4 });
          art.ink(smoothOpen(run), { width: 1.1, color: vivid('#5A5A26'), double: false, roughness: 0.6, opacity: 0.4 });
        }
      }
      // The fine lace, then the raised net: a dark underside, the tan ridge, a pale top edge.
      art.ink(netPath(lace), { width: 0.9, color: NET, double: false, roughness: 0.5, wobblePx: 0.6, opacity: 0.55 });
      for (const [list, w] of groups) {
        art.ink(netPath(list, art.u(1), art.u(1.3)), { width: w + 0.5, color: UNDER, double: false, roughness: 0.6, wobblePx: 0.8, opacity: 0.42 });
        art.ink(netPath(list), { width: w, color: NET, double: false, roughness: 0.6, wobblePx: 0.8 });
      }
      art.ink(netPath(front, -art.u(0.5), -art.u(0.6)), { width: 0.9, color: '#FFFFFF', double: false, roughness: 0.5, wobblePx: 0.6, opacity: 0.45 });
      // The stem scar: a smooth, shallow dimple where the grooves meet, with fine creases round it.
      art.fill(turnedOval(pole.x, pole.y, rs * 1.5, rs * 1.5 * squash, rollDeg), '#CBBF7C', { opacity: 0.92 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        const p0 = rotatePoint([pole.x + Math.cos(a) * rs * 1.05, pole.y + Math.sin(a) * rs * 1.05 * squash], pole.x, pole.y, rollDeg);
        const p1 = rotatePoint([pole.x + Math.cos(a) * rs * 1.5, pole.y + Math.sin(a) * rs * 1.5 * squash], pole.x, pole.y, rollDeg);
        art.ink(`M ${p0[0]} ${p0[1]} L ${p1[0]} ${p1[1]}`, { width: 0.9, color: vivid('#8A7A44'), double: false, opacity: 0.6 });
      }
      art.fill(turnedOval(pole.x, pole.y, rs, rs * squash, rollDeg), '#8A7C42');
      art.fill(turnedOval(pole.x + rs * 0.08, pole.y + rs * squash * 0.22, rs * 0.8, rs * squash * 0.72, rollDeg), '#D2C488');
      art.ink(turnedOval(pole.x, pole.y, rs, rs * squash, rollDeg), { width: 1.3, color: INK, double: false, opacity: 0.7 });
      art.dots([[pole.x + rs * 0.06, pole.y + rs * squash * 0.12]], rs * 0.22, '#6E5630');
      art.dots([[pole.x - rs * 0.02, pole.y + rs * squash * 0.02]], rs * 0.08, '#D8B888');
    },
  });
  art.ink(d, { width: 2.4 });
  art.highlight(`M ${cx - rx * 0.7} ${cy + ry * 0.05} Q ${cx - rx * 0.66} ${cy - ry * 0.42} ${cx - rx * 0.3} ${cy - ry * 0.66}`, { opacity: 0.55 });
}

// ---------- Giant granadilla: a big smooth, faintly three-angled passion fruit ----------

export function giantGranadilla(art, { cx, cy, L, W }) {
  const angle = -9;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t * (1 - t), 0.4) * (0.94 + 0.06 * smoothstep(0.15, 0.75, t)), {
    n: 30,
    angle,
    seed: 'granadilla',
    wobble: 0.008,
    topDip: 0.012,
  });
  // Three faint angles run the length of the fruit; two of them face us.
  const ridges = [-40, 64];
  shadedBody(art, shape.d, {
    fill: '#D4E194',
    shadow: '#92AE56',
    lit: '#F8FADC',
    cx,
    cy,
    rx,
    ry,
    angle,
    rim: shape.rim(0.28),
    rimColor: '#EEF4C4',
    beneath: () => {
      // Natural color: a creamy flush on the sunny side, a hint of pink low on the shaded side.
      blush(art, ...shape.at(0.36, -0.3), rx * 0.7, ry * 0.36, '#F2F0B0', { opacity: 0.14, angle });
      blush(art, ...shape.at(0.74, 0.42), rx * 0.62, ry * 0.3, '#EDB4A0', { opacity: 0.11, angle });
      // Each angle: the face beyond it turns from the light, the face before it catches it.
      for (const g of ridges) {
        art.fill(band(shape, g, g + 20, 0.04, 0.96), '#8EAA52', { opacity: 0.26 });
        art.fill(band(shape, g - 11, g, 0.05, 0.95), '#FBFCE6', { opacity: 0.5 });
      }
      // Faint veins running the length of the thin skin.
      const veins = [-70, -20, 14, 38, 84].map((th) => smoothOpen(shape.meridian(th, 0.08, 0.92, 14).map(([x, y], i) => [x + Math.sin(i * 0.9 + th) * art.u(0.8), y]).map(shape.turn)));
      art.ink(veins.join(' '), { width: 0.9, color: vivid('#A6BE66'), double: false, opacity: 0.4 });
      // A fine, pale stipple over the whole skin, and a few bigger speckles.
      art.dots(
        scatter(shape, 900, 'granadilla-stipple', { t0: 0.04, t1: 0.97, theta: 84 }).map(([x, y]) => [x, y]),
        art.u(0.4),
        '#FFFFF0',
        { opacity: 0.5 },
      );
      const rnd = random('granadilla-speck-size');
      for (const [x, y] of scatter(shape, 70, 'granadilla-specks', { t0: 0.06, t1: 0.95, theta: 80 })) {
        const pale = rnd() < 0.7;
        art.dots([[x, y]], art.u(0.8 + rnd() * 0.9), pale ? '#FFFDE8' : '#86A048', { opacity: pale ? 0.8 : 0.45 });
      }
    },
  });
  art.clipped(shape.d, () => {
    for (const g of ridges) art.ink(smoothOpen(shape.meridian(g, 0.05, 0.95, 18).map(shape.turn)), { width: 1.2, color: vivid('#76903E'), double: false, opacity: 0.5 });
  });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.6, -0.78],
    [0.42, -0.78],
    [0.25, -0.62],
  ]);
  gleam(art, shape, [
    [0.7, -0.74],
    [0.76, -0.7],
  ], { widthPx: 2.4, opacity: 0.6 });
  // The blossom end: a small, dry scar in a shallow ring.
  const [bx, by] = shape.at(0.985, 0.04);
  art.ink(ellipse(bx, by - art.u(0.6), art.u(6), art.u(3.4)), { width: 1, color: vivid('#93A85A'), double: false, opacity: 0.6 });
  art.fill(ellipse(bx, by, art.u(3.4), art.u(2.4)), '#8A7A44');
  art.ink(ellipse(bx, by, art.u(3.4), art.u(2.4)), { width: 1.1, double: false, opacity: 0.8 });
  // A thick green stalk, and a tendril curling from it.
  const [tx, ty] = shape.at(0.008, 0);
  const sw = Math.max(art.u(7), W * 0.075);
  const sl = L * 0.13;
  const stalk = [
    [0, sw * 0.5],
    [-sl * 0.02, -sl * 0.35],
    [sl * 0.06, -sl * 0.7],
    [sl * 0.2, -sl],
  ].map(([x, y]) => rotatePoint([tx + x, ty + y], tx, ty, angle));
  const [nx, ny] = stalk[2];
  tendril(art, nx + sw * 0.2, ny + sw * 0.1, -25, L * 0.4, { turns: 1.5, curl: 1, widthPx: 2.4, color: '#94BA4E' });
  woodyStalk(art, stalk, sw * 1.2, sw * 0.95, { color: '#86A84A', cutColor: '#D6E2A6', bark: 1 });
}

// ---------- Green coconut: a glossy green husk under a brown star-shaped cap ----------

export function greenCoconut(art, { cx, cy, L, W }) {
  const angle = -5;
  const rx = W / 2;
  const ry = L / 2;
  // Broad and round at the stem end, narrowing to a blunt point.
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.46) * Math.pow(1 - t, 0.6), { n: 30, angle, seed: 'coconut', wobble: 0.008 });
  const ridges = [-46, 66];
  shadedBody(art, shape.d, {
    fill: '#72B242',
    shadow: '#2E7C2A',
    lit: '#BEE68A',
    cx,
    cy: cy - ry * 0.05,
    rx,
    ry,
    angle,
    rim: shape.rim(0.3),
    rimColor: '#B6E07C',
    beneath: () => {
      // Natural color: yellower toward the cap, a deeper green toward the tip.
      blush(art, ...shape.at(0.1, 0), rx * 0.75, ry * 0.32, '#BED24E', { opacity: 0.16, angle });
      blush(art, ...shape.at(0.9, 0.1), rx * 0.6, ry * 0.25, '#4E9A34', { opacity: 0.12, angle });
      for (const g of ridges) {
        art.fill(band(shape, g, g + 16, 0.08, 0.98), '#3A8A2C', { opacity: 0.22 });
        art.fill(band(shape, g - 10, g, 0.1, 0.96), '#D8F0A6', { opacity: 0.38 });
      }
      // The fibrous husk shows through the skin as fine lengthwise streaks.
      const fibres = [];
      for (let th = -82; th <= 82; th += 7) {
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const t = 0.13 + (0.84 * i) / 14;
          pts.push(shape.local(t, Math.sin(rad(th + 1.6 * Math.sin(t * 9 + th)))));
        }
        fibres.push(smoothOpen(pts.map(shape.turn)));
      }
      art.ink(fibres.join(' '), { width: 0.8, color: vivid('#4E9A32'), double: false, opacity: 0.22 });
      // A light dusting of pale specks.
      art.dots(
        scatter(shape, 160, 'coconut-specks', { t0: 0.12, t1: 0.96, theta: 80 }).map(([x, y]) => [x, y]),
        art.u(0.55),
        '#E4F6BC',
        { opacity: 0.55 },
      );
    },
  });
  // Glossy: light bounced up from the palm along the lower right, and the angles' fine edges.
  art.clipped(shape.d, () => {
    for (const g of ridges) art.ink(smoothOpen(shape.meridian(g, 0.12, 0.96, 16).map(shape.turn)), { width: 1.2, color: vivid('#2F6A20'), double: false, opacity: 0.4 });
  });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.6, -0.8],
    [0.42, -0.8],
    [0.27, -0.64],
  ], { widthPx: 4.5, opacity: 0.9 });
  gleam(art, shape, [
    [0.7, -0.77],
    [0.76, -0.73],
  ], { widthPx: 3.4, opacity: 0.7 });
  art.dots([shape.at(0.2, -0.36)], art.u(1.6), '#FFFFFF', { opacity: 0.85 });
  // The cap: six stiff tepals, three outer and three inner, lying on the top
  // of the fruit, which we see a little from above.
  const [ccx, ccy] = shape.at(0.075, 0.02);
  const R = W * 0.26;
  const q = 0.48;
  const dome = rx * 1.1;
  const toCap = (r, a) => rotatePoint([ccx + Math.cos(a) * r, ccy + Math.sin(a) * r * q + ((r * r) / (2 * dome)) * 0.88], ccx, ccy, angle);
  // One tepal, pointing along +u, in units of R.
  const lobe = [
    [0.02, -0.3],
    [0.3, -0.38],
    [0.6, -0.26],
    [0.86, -0.09],
    [1, 0],
    [0.86, 0.09],
    [0.6, 0.26],
    [0.3, 0.38],
    [0.02, 0.3],
  ];
  const onCap = (a, size) => ([u, v]) => toCap(Math.hypot(u, v) * R * size, a + Math.atan2(v, u));
  const tepal = (a, size) => smoothClosed(lobe.map(onCap(a, size)), 0.75);
  // Each tepal: a dry, brown margin round a greener heart.
  const outer = [90, 210, 330].map((deg) => ({ a: rad(deg), size: 1, edge: '#9C7442', heart: '#7E8A3E' }));
  const inner = [30, 150, 270].map((deg) => ({ a: rad(deg), size: 0.82, edge: '#8E6A3A', heart: '#8E9C44' }));
  // The cap's soft shadow on the glossy skin.
  art.clipped(shape.d, () => faded(art, 0.3, () => art.transformed(`translate(${art.u(3)} ${art.u(5)})`, () => [...outer, ...inner].forEach((t) => art.fill(tepal(t.a, t.size), '#1E3A12')))));
  const litSpot = ellipse(ccx - R * 0.4, ccy - R * 0.25, R * 0.75, R * 0.45);
  for (const t of [...outer, ...inner]) {
    const d = tepal(t.a, t.size);
    art.fill(d, t.edge);
    art.clipped(d, () => art.fill(smoothClosed(lobe.map(([u, v]) => [u * 0.78, v * 0.62]).map(onCap(t.a, t.size)), 0.75), t.heart));
    art.hatch(d, shade(t.edge, -0.45), { angle: -50, gapPx: 3, opacity: 0.42, except: litSpot });
    // Fine fibres along the tepal.
    for (const v of [-0.14, 0, 0.14]) art.ink(smoothOpen([[0.12, v * 0.8], [0.5, v], [0.82, v * 0.4]].map(onCap(t.a, t.size))), { width: 0.9, color: vivid(shade(t.edge, -0.5)), double: false, opacity: 0.45 });
    art.ink(d, { width: 1.6 });
  }
  // A stub of the thick, fibrous stalk.
  const rs = R * 0.25;
  const sh = R * 0.3;
  const [bx, by] = [ccx, ccy];
  const stalk = `M ${bx - rs} ${by} L ${bx - rs * 0.9} ${by - sh} A ${rs * 0.9} ${rs * 0.9 * q} 0 0 1 ${bx + rs * 0.9} ${by - sh} L ${bx + rs} ${by} A ${rs} ${rs * q} 0 0 1 ${bx - rs} ${by} Z`;
  art.transformed(`rotate(${angle} ${bx} ${by})`, () => {
    art.fill(stalk, '#86763E');
    art.hatch(stalk, '#3F3A1E', { angle: -50, gapPx: 3, opacity: 0.45, except: `M ${bx - rs * 1.2} ${by + rs} L ${bx - rs * 1.2} ${by - sh - rs} L ${bx - rs * 0.1} ${by - sh - rs} L ${bx - rs * 0.1} ${by + rs} Z` });
    art.ink(stalk, { width: 1.8 });
    const cut = ellipse(bx, by - sh, rs * 0.9, rs * 0.9 * q);
    art.fill(cut, '#DCC48C');
    art.ink(cut, { width: 1.3 });
    art.dots([[bx - rs * 0.25, by - sh - rs * 0.1 * q], [bx + rs * 0.3, by - sh + rs * 0.15 * q], [bx + rs * 0.02, by - sh + rs * 0.35 * q]], art.u(0.8), '#8A6A3A', { opacity: 0.8 });
  });
}

// ---------- Cempedak: long, cylindrical, tiled with low many-sided bumps ----------

/**
 * Low hexagonal bumps tiling a long fruit: rows spaced evenly over the
 * surface (so they crowd toward the rounded ends), each going round the fruit
 * with as many cells as fit. Returns the cells facing us, each with its
 * corners [x, y] and centre, s (the sine of its angle round the fruit) and t.
 */
function hexCells(shape, L, r, seed) {
  const N = 600;
  const arcs = [0];
  for (let i = 1; i <= N; i++) arcs.push(arcs[i - 1] + Math.hypot(L / N, shape.half(i / N) - shape.half((i - 1) / N)));
  const total = arcs[N];
  const tAt = (a) => {
    const x = Math.max(0, Math.min(total, a));
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (arcs[mid] < x) lo = mid;
      else hi = mid;
    }
    return (lo + (x - arcs[lo]) / (arcs[hi] - arcs[lo] || 1)) / N;
  };
  const rnd = random(seed);
  const rows = Math.round(total / (1.5 * r));
  const dv = total / rows;
  const cells = [];
  const point = (t, theta) => shape.at(t, Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, theta))));
  for (let i = 0; i < rows; i++) {
    const a = (i + 0.5) * dv;
    const t = tAt(a);
    const R = shape.half(t);
    if (R < r * 0.7) continue;
    const n = Math.max(4, Math.round((2 * Math.PI * R) / (Math.sqrt(3) * r)));
    const dTheta = (2 * Math.PI) / n;
    const offset = (i % 2) * (dTheta / 2) + (rnd() - 0.5) * dTheta * 0.15;
    for (let j = 0; j < n; j++) {
      const theta = -Math.PI + offset + j * dTheta;
      if (Math.abs(theta) > Math.PI / 2 + dTheta * 0.6) continue;
      const corners = [];
      for (let k = 0; k < 6; k++) {
        const phi = rad(-90 + 60 * k);
        const jitter = 1 + (rnd() - 0.5) * 0.12;
        corners.push(point(tAt(a + Math.sin(phi) * r * jitter), theta + (Math.cos(phi) * r * jitter) / R));
      }
      cells.push({ corners, centre: point(t, theta), s: Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, theta))), t });
    }
  }
  return cells;
}

/** Shrinks a polygon toward its centre. */
const shrink = (pts, [x, y], f) => pts.map(([px, py]) => [x + (px - x) * f, y + (py - y) * f]);

export function cempedak(art, { cx, cy, L, W }) {
  const angle = 20;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 2.6), 1 / 2.6) * (1 + 0.03 * Math.sin(t * 9 + 0.6)), {
    n: 34,
    angle,
    seed: 'cempedak',
    wobble: 0.01,
    bend: (t) => 0.16 * Math.sin(Math.PI * t),
  });
  const cells = hexCells(shape, L, Math.max(W * 0.045, art.u(5.2)), 'cempedak-cells');
  shadedBody(art, shape.d, {
    fill: '#A08636',
    shadow: '#8A6420',
    lit: '#FFF2B4',
    cx,
    cy,
    rx,
    ry,
    angle,
    softLit: true,
    rim: shape.rim(0.22),
    rimColor: '#F2DC8E',
    beneath: () => {
      // The tiles, in mottled mustard, yellow-green and orange-brown: greener
      // toward the stalk, browner toward the blossom end.
      const rnd = random('cempedak-tint');
      const tints = ['#E4C458', '#D8BE52', '#C8C256', '#DEA24A', '#EBD06A'];
      const tiles = tints.map(() => []);
      const lit = [];
      const dark = [];
      for (const c of cells) {
        const g = rnd();
        const k = c.t < 0.3 && g < 0.5 ? 2 : c.t > 0.65 && g < 0.45 ? 3 : Math.floor(rnd() * tints.length);
        const poly = shrink(c.corners, c.centre, 0.88);
        tiles[k].push(smoothClosed(poly, 0.4));
        // Each tile is a low pyramid: the facets facing the light are paler, the others darker.
        for (let i = 0; i < 6; i++) {
          const a = poly[i];
          const b = poly[(i + 1) % 6];
          const mx = (a[0] + b[0]) / 2 - c.centre[0];
          const my = (a[1] + b[1]) / 2 - c.centre[1];
          const dot = (mx * LIGHT[0] + my * LIGHT[1]) / (Math.hypot(mx, my) || 1);
          const tri = `M ${c.centre[0]} ${c.centre[1]} L ${a[0]} ${a[1]} L ${b[0]} ${b[1]} Z`;
          if (dot > 0.3) lit.push(tri);
          else if (dot < -0.3) dark.push(tri);
        }
      }
      tiles.forEach((g, k) => g.length && art.fill(g.join(' '), tints[k], { roughness: 0.3 }));
      art.fill(lit.join(' '), '#FFF2B0', { opacity: 0.36, roughness: 0.2 });
      art.fill(dark.join(' '), '#6E5418', { opacity: 0.18, roughness: 0.2 });
      // Brownish patches and a greener stalk end.
      blush(art, ...shape.at(0.72, 0.35), rx * 0.95, ry * 0.32, '#A8642A', { opacity: 0.08, angle });
      blush(art, ...shape.at(0.08, 0), rx * 0.85, ry * 0.18, '#94A23E', { opacity: 0.1, angle });
      // Fine specks on the tiles, a few dark blemishes, and the dark point
      // left in the middle of each bump.
      const srnd = random('cempedak-specks');
      const specks = [];
      for (const c of cells) {
        for (let i = 0; i < 2; i++) {
          const [p, q2] = [c.corners[Math.floor(srnd() * 6)], srnd() * 0.6];
          specks.push([c.centre[0] + (p[0] - c.centre[0]) * q2, c.centre[1] + (p[1] - c.centre[1]) * q2]);
        }
      }
      art.dots(specks, art.u(0.45), '#7A5A1E', { opacity: 0.4 });
      const blemishes = cells.filter(() => srnd() < 0.035).map((c) => c.centre);
      art.dots(blemishes, art.u(2.2), '#8E5A22', { opacity: 0.3 });
      art.dots(
        cells.map((c) => c.centre),
        art.u(0.75),
        '#4A3A14',
        { opacity: 0.55 },
      );
    },
  });
  art.ink(shape.d, { width: 2.4 });
  // A matte skin: a soft gleam broken up by the bumps.
  const grnd = random('cempedak-glints');
  const glints = cells.filter((c) => c.s < -0.35 && c.s > -0.8 && c.t > 0.22 && c.t < 0.62 && grnd() < 0.6).map((c) => [c.centre[0] - art.u(1.6), c.centre[1] - art.u(1.6)]);
  art.dots(glints, art.u(1.1), '#FFFFFF', { opacity: 0.7 });
  gleam(art, shape, [
    [0.56, -0.74],
    [0.42, -0.76],
    [0.28, -0.68],
  ], { opacity: 0.35, widthPx: 2.6 });
  // A long woody stalk.
  const [ax, ay] = shape.axis(0);
  const sw = W * 0.085;
  const sl = L * 0.2;
  const stalk = [
    [ax, ay + sw * 0.7],
    [ax - sl * 0.02, ay - sl * 0.3],
    [ax + sl * 0.05, ay - sl * 0.62],
    [ax + sl * 0.17, ay - sl * 0.92],
  ].map((p) => rotatePoint(p, cx, cy, angle));
  woodyStalk(art, stalk, sw * 1.35, sw * 0.85, { color: '#86653A', cutColor: '#D8B67E', bark: 2 });
}

// ---------- Maradol papaya: long and green, ripening in yellow-orange streaks ----------

export function maradolPapaya(art, { cx, cy, L, W }) {
  const angle = 9;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(
    cx,
    cy,
    L,
    W,
    (t) => Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 2.3), 1 / 2.3) * (0.84 + 0.16 * smoothstep(0, 0.55, t)) * (1 - 0.05 * smoothstep(0.7, 1, t)),
    { n: 32, angle, seed: 'maradol', wobble: 0.008 },
  );
  // Five lobes run the length of the fruit; three of the grooves between them face us.
  const grooves = [-56, -4, 48];
  shadedBody(art, shape.d, {
    fill: '#6A9E3A',
    shadow: '#2F7428',
    lit: '#B6DA76',
    cx,
    cy,
    rx,
    ry,
    angle,
    softLit: true,
    rim: shape.rim(0.3),
    rimColor: '#C4E08A',
    beneath: () => {
      // Ripening: yellow-orange comes through from the blossom end, first in
      // the grooves, in streaks that taper up the fruit, and in a few patches.
      const streak = (theta, tTop, width, opacity, color) => {
        const edge = (side) => {
          const out = [];
          for (let i = 0; i <= 18; i++) {
            const f = i / 18;
            const wave = Math.sin(f * Math.PI * 2.2 + theta) * 2 + Math.sin(f * Math.PI * 6.3 + theta * 2) * 0.8;
            const w = width * Math.pow(f, 0.5);
            out.push(shape.local(tTop + (0.985 - tTop) * f, Math.sin(rad(Math.max(-89, Math.min(89, theta + wave + side * w))))));
          }
          return out;
        };
        art.fill(smoothClosed([...edge(-1), ...edge(1).reverse()].map(shape.turn)), color, { opacity });
      };
      // A warm flush over the blossom end.
      blush(art, ...shape.at(0.93, 0.02), rx * 1.05, ry * 0.26, '#F4B848', { opacity: 0.26, angle, steps: 5 });
      for (const [theta, tTop, w] of [
        [-56, 0.32, 24],
        [-4, 0.22, 26],
        [48, 0.3, 24],
        [-84, 0.5, 14],
        [22, 0.58, 12],
        [82, 0.45, 16],
      ]) {
        streak(theta, tTop, w, 0.72, '#F5C04A');
        streak(theta, Math.min(0.9, tTop + 0.1), w * 0.55, 0.8, '#F6A43C');
        streak(theta, Math.min(0.92, tTop + 0.22), w * 0.25, 0.75, '#F28A36');
      }
      blush(art, ...shape.at(0.58, 0.55), rx * 0.24, ry * 0.08, '#F4B44A', { opacity: 0.28, angle, steps: 4 });
      blush(art, ...shape.at(0.33, -0.4), rx * 0.18, ry * 0.06, '#F4C050', { opacity: 0.28, angle, steps: 4 });
      // Faint ridges between the lobes.
      for (const g of grooves) {
        art.fill(band(shape, g - 12, g, 0.04, 0.96, 18), '#357A2A', { opacity: 0.14 });
        art.fill(band(shape, g, g + 8, 0.06, 0.94, 18), '#E2F2B0', { opacity: 0.25 });
      }
      // Fine pale lenticels all over, and a few tiny brown latex marks.
      art.dots(
        scatter(shape, 520, 'maradol-lenticels', { t0: 0.04, t1: 0.96, theta: 84 }).map(([x, y]) => [x, y]),
        art.u(0.42),
        '#F0F8D0',
        { opacity: 0.5 },
      );
      art.dots(scatter(shape, 46, 'maradol-freckles', { t0: 0.08, t1: 0.92 }).map(([x, y]) => [x, y]), art.u(0.8), '#F0F8D0', { opacity: 0.6 });
      art.dots(scatter(shape, 9, 'maradol-latex', { t0: 0.15, t1: 0.85, theta: 60 }).map(([x, y]) => [x, y]), art.u(1.1), '#8A6A3A', { opacity: 0.5 });
    },
  });
  art.clipped(shape.d, () => {
    for (const g of grooves) art.ink(smoothOpen(shape.meridian(g, 0.06, 0.94, 18).map(shape.turn)), { width: 1.1, color: vivid('#2F6A20'), double: false, opacity: 0.26 });
  });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.6, -0.78],
    [0.42, -0.78],
    [0.24, -0.66],
  ]);
  gleam(art, shape, [
    [0.7, -0.74],
    [0.75, -0.71],
  ], { widthPx: 2.4, opacity: 0.6 });
  // The dried flower at the blossom end, and a short thick stem in a little collar.
  const [bx, by] = shape.at(0.985, 0);
  art.fill(ellipse(bx, by, art.u(3.6), art.u(2.8)), '#5E4A2E');
  art.ink(ellipse(bx, by, art.u(3.6), art.u(2.8)), { width: 1.2, double: false });
  const [tx, ty] = shape.at(0, 0);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    const cw = Math.max(art.u(8), W * 0.11);
    art.fill(ellipse(tx, ty + art.u(2.5), cw * 0.95, cw * 0.32), '#5E9032');
    art.ink(ellipse(tx, ty + art.u(2.5), cw * 0.95, cw * 0.32), { width: 1.1, double: false, opacity: 0.7 });
    stem(art, tx, ty + art.u(2), L * 0.055, cw, '#78963E', 0.05);
  });
}

export const DRAWINGS = {
  pomelo,
  cantaloupe,
  'giant granadilla': giantGranadilla,
  'green coconut': greenCoconut,
  cempedak,
  'Maradol papaya': maradolPapaya,
};

export const SIZES = {
  pomelo: { lengthCm: 15, widthCm: 14 },
  cantaloupe: { lengthCm: 14.5, widthCm: 14 },
  'giant granadilla': { lengthCm: 21, widthCm: 12.5 },
  'green coconut': { lengthCm: 20, widthCm: 17 },
  cempedak: { lengthCm: 27, widthCm: 12.5 },
  'Maradol papaya': { lengthCm: 30, widthCm: 14 },
};

/**
 * Drawings that reach well beyond the fruit's length, as a multiple of it
 * (measured from the rendered drawing): the pomelo's leaf, the granadilla's
 * stalk and tendril, and the cempedak's long stalk, which moves it to the
 * farthest framing.
 */
export const EXTENT = {
  pomelo: 1.32,
  'giant granadilla': 1.17,
  cempedak: 1.2,
};
