// Fruit drawings (melons): the biggest fruits, for the last weeks. Each entry
// in DRAWINGS is keyed by the fruit's name in content/sizes/weeks.json and
// draws it at true size; SIZES gives the preview size (cm). See exemplars.mjs
// for the conventions and the house style.
//
// Same order as the exemplars: the body (cast shadow, color, shading), surface
// detail, the ink outline, a highlight on the upper left, then stems and
// crowns with their own fill and ink. These are big on the card, so each gets
// a second, softer layer of shading, a thin rim of light bounced back off the
// palm along its shadow side, and fine texture.

import { INK, ellipse, oval, random, rotatePoint, shade, smoothClosed, smoothOpen, vivid } from '../kit.mjs';
import { stem } from './exemplars.mjs';

// ---------- Shared helpers (after medium.mjs) ----------

const smoothstep = (a, b, t) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const rad = (deg) => (deg * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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

/**
 * A fruit body: like art.body (which still gives the cast shadow and base
 * color), but the shading is clipped to the fruit and its ovals turn with a
 * tilted fruit. Over the shadow lies a soft secondary layer, a half-tone
 * where the form starts to turn away, so the light melts into the shade.
 * `beneath` draws color and texture that the shading should fall across.
 * `softLit` lays the lit area down in five faint steps, so it has no hard
 * edge. The ink outline is left to the caller, after the surface detail.
 */
function shadedBody(art, d, { fill, shadow = shade(fill, -0.22), lit = shade(fill, 0.18), cx, cy, rx, ry, angle = 0, hatchShadow = true, softLit = false, beneath = null, shadowOpacity = 0.45, halfTone = 0.16, hatchOpacity = 0.4 }) {
  art.body(d, { fill, outline: false });
  const ov = (dx, dy, a, b) => {
    const [x, y] = rotatePoint([cx + dx, cy + dy], cx, cy, angle);
    return turnedOval(x, y, a, b, angle);
  };
  art.clipped(d, () => {
    if (beneath) beneath();
    art.shadowFill(d, shadow, { except: ov(-rx * 0.2, -ry * 0.22, rx * 0.86, ry * 0.84), opacity: shadowOpacity });
    if (halfTone) art.shadowFill(d, shadow, { except: ov(-rx * 0.27, -ry * 0.29, rx * 0.71, ry * 0.69), opacity: halfTone });
    if (hatchShadow) art.hatch(d, shade(shadow, -0.2), { except: ov(-rx * 0.08, -ry * 0.1, rx * 0.95, ry * 0.93), opacity: hatchOpacity, angle: -50 });
    if (softLit) {
      for (let i = 0; i < 5; i++) {
        const f = i / 4;
        art.fill(ov(-rx * (0.26 + 0.11 * f), -ry * (0.28 + 0.11 * f), rx * (0.58 - 0.33 * f), ry * (0.52 - 0.31 * f)), lit, { opacity: 0.16 });
      }
    } else {
      art.fill(ov(-rx * 0.32, -ry * 0.34, rx * 0.42, ry * 0.36), lit, { opacity: 0.65 });
    }
  });
}

/**
 * Light bounced back off the palm: a thin, lighter line just inside the
 * shadow-side edge, strongest in the middle and fading toward both ends.
 * `pts` run along that edge (already inset from the outline).
 */
function rimLight(art, clip, pts, color, { widthPx = 2.6, opacity = 0.55 } = {}) {
  const n = pts.length - 1;
  const part = (a, b) => pts.slice(Math.round(n * a), Math.round(n * b) + 1);
  const line = { double: false, roughness: 0.4, wobblePx: 0.6, color: vivid(color) };
  art.clipped(clip, () => {
    art.ink(smoothOpen(pts), { ...line, width: widthPx, opacity: opacity * 0.4 });
    art.ink(smoothOpen(part(0.16, 0.84)), { ...line, width: widthPx, opacity: opacity * 0.5 });
    art.ink(smoothOpen(part(0.32, 0.68)), { ...line, width: widthPx * 0.85, opacity: opacity * 0.5 });
  });
}

/** Points along an oval's edge from angle `from` to `to` (deg; 0 = right, 90 = down), pulled in by `inset`, turned by `angle`. */
function ovalEdge(cx, cy, rx, ry, { angle = 0, from = -25, to = 125, inset = 0, n = 26 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(from + ((to - from) * i) / n);
    pts.push(rotatePoint([cx + Math.cos(a) * (rx - inset), cy + Math.sin(a) * (ry - inset)], cx, cy, angle));
  }
  return pts;
}

/**
 * A fruit outline from its width profile: long axis vertical, then turned by
 * `angle` (deg) about (cx, cy). hw(t) is the half-width at t (0 = top,
 * 1 = bottom), normalized so the widest point is W / 2. `local(t, s)` is a
 * point on the visible face before turning, s = -1 … 1 across (the sine of
 * the angle around the axis); `at(t, s)` is the same point turned.
 */
function profileShape(cx, cy, L, W, hw, { n = 24, angle = 0, wobble = 0.012, seed = 'shape' } = {}) {
  let max = 0;
  for (let i = 1; i < 400; i++) max = Math.max(max, hw(i / 400));
  const half = (t) => (Math.max(0, hw(clamp(t, 0, 1))) / max) * (W / 2);
  const axis = (t) => [cx, cy - L / 2 + t * L];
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
  const pts = [axis(0), ...right, axis(1), ...left.reverse()].map(turn);
  const local = (t, s) => {
    const [ax, ay] = axis(t);
    return [ax + s * half(t), ay];
  };
  return { d: smoothClosed(pts), half, axis, turn, local, at: (t, s) => turn(local(t, s)) };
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

/** Seeded points spread evenly over the visible half of an oval fruit, crowding toward the rim as a ball's surface does. */
function faceScatter(cx, cy, rx, ry, count, seed, reach = 0.97) {
  const rnd = random(seed);
  const out = [];
  for (let i = 0; i < count; i++) {
    const z = rnd();
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z) * reach;
    out.push([cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry, Math.cos(a) * r, Math.sin(a) * r]);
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

/** Like blush, but with a ragged, irregular edge: a natural patch of color. */
function blotch(art, x, y, rx, ry, color, { opacity = 0.12, steps = 5, inner = 0.3, wobble = 0.25, angle = 0, seed = 'blotch' } = {}) {
  const rnd = random(seed);
  const n = 12;
  const radii = [];
  for (let j = 0; j < n; j++) radii.push(1 + (rnd() * 2 - 1) * wobble);
  for (let i = 0; i < steps; i++) {
    const f = 1 - (i / Math.max(1, steps - 1)) * (1 - inner);
    const pts = radii.map((r, j) => {
      const a = (j / n) * Math.PI * 2;
      return rotatePoint([x + Math.cos(a) * rx * r * f, y + Math.sin(a) * ry * r * f], x, y, angle);
    });
    art.fill(smoothClosed(pts), color, { opacity });
  }
}

/** A highlight through points given as [t, s] on a profile shape. */
function gleam(art, shape, ts, options = {}) {
  art.highlight(smoothOpen(ts.map(([t, s]) => shape.at(t, s))), options);
}

/** Moves each point `by` (mm) toward (cx, cy): an outline pulled in a little. */
const pullIn = (pts, cx, cy, by) =>
  pts.map(([x, y]) => {
    const d = Math.hypot(cx - x, cy - y) || 1;
    return [x + ((cx - x) / d) * by, y + ((cy - y) / d) * by];
  });

/**
 * A round fruit seen a little from above, for placing marks on its skin. The
 * stem end (lat 90) is tipped `tilt` degrees toward us, and the whole ball
 * turned `turn` degrees in the picture. at(lat, lon) gives [x, y, z]: the
 * point in the picture and how squarely it faces us (z < 0: round the back).
 * onFace(lat, lon) is the same point, but one round the back is pulled onto
 * the rim, so shapes that wrap out of sight can be clipped to the fruit.
 */
function ball(cx, cy, rx, ry, { tilt = 20, turn = 0 } = {}) {
  const e = rad(tilt);
  const at = (lat, lon) => {
    const la = rad(lat);
    const lo = rad(lon);
    const x = Math.cos(la) * Math.sin(lo);
    const y = Math.sin(la);
    const z = Math.cos(la) * Math.cos(lo);
    const y2 = y * Math.cos(e) - z * Math.sin(e);
    const z2 = y * Math.sin(e) + z * Math.cos(e);
    const [px, py] = rotatePoint([cx + x * rx, cy - y2 * ry], cx, cy, turn);
    return [px, py, z2];
  };
  const onFace = (lat, lon) => {
    const [px, py, z] = at(lat, lon);
    if (z >= 0) return [px, py];
    const [ux, uy] = rotatePoint([px, py], cx, cy, -turn);
    const nx = (ux - cx) / rx;
    const ny = (uy - cy) / ry;
    const k = 1 / Math.max(1e-6, Math.hypot(nx, ny));
    return rotatePoint([cx + nx * k * rx, cy + ny * k * ry], cx, cy, turn);
  };
  return { at, onFace, tilt: e };
}

/** A thick stroke with an ink edge: an inked line, then the color down its middle. Widths in display pixels. */
function tube(art, d, color, widthPx, { edgePx = 2.4, shine = null } = {}) {
  const soft = { double: false, roughness: 0.35, wobblePx: 0.5 };
  art.ink(d, { ...soft, width: widthPx + edgePx });
  art.ink(d, { ...soft, width: widthPx, color: vivid(color) });
  if (shine) art.ink(shine, { ...soft, width: Math.max(1, widthPx * 0.28), color: vivid(shade(color, 0.4)), opacity: 0.85 });
}

/**
 * The exemplars' stem, with a couple of fibrous ridges along it and its cut
 * end showing as a pale little oval.
 */
function cutStem(art, x, y, len, width, color, bend, { face = '#D2C98F', ridges = 2 } = {}) {
  stem(art, x, y, len, width, color, bend);
  for (let i = 1; i <= ridges; i++) {
    const f = i / (ridges + 1) - 0.5;
    const x0 = x + f * width * 0.85;
    const x1 = x + len * bend + width * (0.5 + f * 0.85);
    const y1 = y - len + width * (0.1 + f * 0.17) + width * 0.08;
    art.ink(`M ${x0} ${y - width * 0.1} Q ${x0 + len * bend * 0.35} ${y - len * 0.62} ${x1} ${y1}`, { width: 0.9, color: vivid(shade(color, -0.42)), double: false, opacity: 0.6 });
  }
  const mx = x + len * bend + width / 2;
  const my = y - len + width * 0.1;
  const cut = turnedOval(mx, my, width * 0.5, width * 0.17, (Math.atan2(0.2, 1) * 180) / Math.PI);
  art.fill(cut, face);
  art.ink(cut, { width: 1.2, double: false });
}

// ---------- Winter melon: oblong, dark green, dusted with chalky white wax ----------

const WAX = '#E4EBE3';

export function winterMelon(art, { cx, cy, L, W }) {
  const angle = -6;
  const rx = W / 2;
  const ry = L / 2;
  // Long and barrel-like: nearly straight sides, full rounded ends.
  const p = 2.6;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** p), 1 / p) * (0.95 + 0.05 * t), {
    n: 32,
    angle,
    seed: 'winter-melon',
    wobble: 0.006,
  });
  // The wax bloom: frosted heavily over both ends, in softer patches between,
  // rubbed thin where hands have held it: [t, theta (deg), dt, dTheta (deg)].
  const patches = [
    [0.05, 0, 0.12, 90],
    [0.95, 6, 0.12, 90],
    [0.3, -52, 0.12, 30],
    [0.56, 40, 0.11, 32],
    [0.76, -44, 0.08, 26],
    [0.2, 38, 0.07, 22],
    [0.48, -12, 0.06, 15],
    [0.84, 26, 0.05, 16],
  ];
  const waxiness = (t, th) => {
    let w = 0;
    for (const [pt, pth, dt, dth] of patches) w = Math.max(w, Math.exp(-(((t - pt) / dt) ** 2) - ((th - rad(pth)) / rad(dth)) ** 2));
    return w;
  };
  const patchPath = ([t, th, dt, dth], f, seed) => {
    const rnd = random(seed);
    const pts = [];
    for (let j = 0; j < 13; j++) {
      const a = (j / 13) * Math.PI * 2;
      const r = (1 + (rnd() * 2 - 1) * 0.28) * f;
      pts.push(shape.at(clamp(t + Math.sin(a) * dt * r, 0, 1), Math.sin(clamp(rad(th + Math.cos(a) * dth * r), -Math.PI / 2, Math.PI / 2))));
    }
    return smoothClosed(pts);
  };
  shadedBody(art, shape.d, {
    fill: '#2D5B37',
    shadow: '#163221',
    lit: '#5F9461',
    cx,
    cy,
    rx,
    ry,
    angle,
    softLit: true,
    beneath: () => {
      // A thin frosting all over, then the thicker wax in soft-edged patches.
      art.fill(shape.d, WAX, { opacity: 0.1 });
      patches.forEach((q, i) => {
        for (let s = 0; s < 8; s++) art.fill(patchPath(q, 1.2 - s * 0.12, `wax-${i}`), WAX, { opacity: 0.085 });
      });
      // Fine chalky texture: short strokes rubbed along the fruit and a dust of
      // specks, both crowded where the wax lies thick.
      const rnd = random('wax-texture');
      const dashes = [];
      for (const [x, y, t, s] of scatter(shape, 1300, 'wax-dashes', { theta: 82 })) {
        if (rnd() > 0.05 + 0.85 * waxiness(t, Math.asin(s))) continue;
        const len = art.u(1 + rnd() * 1.8);
        const [dx, dy] = rotatePoint([0, len], 0, 0, angle + (rnd() - 0.5) * 18);
        dashes.push(`M ${x} ${y} L ${x + dx} ${y + dy}`);
      }
      art.ink(dashes.join(' '), { width: 0.8, color: vivid('#F3F7F1'), double: false, roughness: 0.3, wobblePx: 0.3, opacity: 0.42 });
      const specks = scatter(shape, 2400, 'wax-specks', { theta: 84 }).filter(([, , t, s]) => rnd() < 0.1 + 0.85 * waxiness(t, Math.asin(s)));
      art.dots(
        specks.map(([x, y]) => [x, y]),
        art.u(0.5),
        '#F6F8F3',
        { opacity: 0.55 },
      );
    },
  });
  // Light bounced off the palm along the shadow side: the waxy skin glows a little there.
  const edge = [];
  for (let i = 0; i <= 20; i++) edge.push(shape.at(0.2 + i * 0.04, 1));
  for (let i = 1; i <= 5; i++) edge.push(shape.at(1 - i * 0.03, -1));
  rimLight(art, shape.d, pullIn(edge, ...shape.at(0.55, 0), art.u(3.2)), '#9ACB98', { opacity: 0.6 });
  // A slight fuzz of fine hairs round the edge: dark against the hands, pale where they catch the light.
  const rnd = random('winter-fuzz');
  const dark = [];
  const pale = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 80; i++) {
      const t = 0.012 + (i / 79) * 0.976 + (rnd() - 0.5) * 0.006;
      const p0 = shape.at(t, side);
      const pa = shape.at(Math.max(0, t - 0.004), side);
      const pb = shape.at(Math.min(1, t + 0.004), side);
      let nx = pb[1] - pa[1];
      let ny = -(pb[0] - pa[0]);
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      if (nx * (p0[0] - cx) + ny * (p0[1] - cy) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const out = art.u(1.8 + rnd() * 2);
      const lean = (rnd() - 0.5) * 1.1;
      const hair = `M ${p0[0] - nx * art.u(1.4)} ${p0[1] - ny * art.u(1.4)} L ${p0[0] + (nx - ny * lean) * out} ${p0[1] + (ny + nx * lean) * out}`;
      // Light from the upper left: hairs on that side glint.
      if (nx * -0.6 + ny * -0.8 > 0.2 && rnd() < 0.6) pale.push(hair);
      else dark.push(hair);
    }
  }
  art.ink(dark.join(' '), { width: 0.9, double: false, roughness: 0.3, wobblePx: 0.4, opacity: 0.5 });
  art.ink(shape.d, { width: 2.4 });
  art.ink(pale.join(' '), { width: 0.9, color: '#EEF2EA', double: false, roughness: 0.3, wobblePx: 0.4, opacity: 0.75 });
  // The wax makes it matte: a soft, broken gleam.
  gleam(art, shape, [
    [0.6, -0.8],
    [0.42, -0.83],
    [0.25, -0.73],
  ], { opacity: 0.5, widthPx: 3.4 });
  gleam(art, shape, [
    [0.68, -0.78],
    [0.74, -0.75],
  ], { opacity: 0.4, widthPx: 2.8 });
  // The dry little scar of the flower at the blossom end.
  const [bx, by] = shape.at(0.975, 0.06);
  art.fill(turnedOval(bx, by, art.u(4.5), art.u(2.2), angle), '#9C8C58');
  art.dots([[bx, by]], art.u(1.2), '#5A4A2A', { opacity: 0.9 });
  art.ink(turnedOval(bx, by, art.u(4.5), art.u(2.2), angle), { width: 1, double: false, opacity: 0.7 });
  // A short, sturdy, ridged stalk on a little round scar, its cut end drying.
  const [tx, ty] = shape.at(0.0, 0);
  const sw = Math.max(art.u(6), rx * 0.15);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    const scar = ellipse(tx, ty + art.u(2.5), sw * 1.05, sw * 0.38);
    art.fill(scar, '#56743E');
    art.ink(scar, { width: 1.4, double: false });
    cutStem(art, tx, ty + art.u(3), ry * 0.12, sw, '#77854A', 0.28, { face: '#CFC88E' });
  });
}

// ---------- Honeydew: round, smooth, pale creamy green ----------

export function honeydewMelon(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const turn = 10;
  const b = ball(cx, cy, rx, ry, { tilt: 24, turn });
  const d = oval(cx, cy, rx, ry, { points: 20, wobble: 0.01, seed: 'honeydew', rotate: turn });
  const [sx, sy] = b.at(90, 0);
  shadedBody(art, d, {
    fill: '#DCE3A3',
    shadow: '#A4AB6E',
    lit: '#FCF9DC',
    cx,
    cy,
    rx,
    ry,
    angle: turn,
    softLit: true,
    beneath: () => {
      // Creamy where the sun reached, a cooler green round the stem end and the far side.
      blush(art, cx - rx * 0.28, cy - ry * 0.12, rx * 0.85, ry * 0.8, '#F3E7A4', { opacity: 0.15 });
      blush(art, sx, sy + ry * 0.12, rx * 0.75, ry * 0.42, '#BDD088', { opacity: 0.12, angle: turn });
      blush(art, cx + rx * 0.45, cy + ry * 0.45, rx * 0.75, ry * 0.62, '#B5C982', { opacity: 0.11 });
      // A fine, satiny skin: tiny pale flecks and fewer darker ones.
      const fr = random('honeydew-flecks');
      const flecks = faceScatter(cx, cy, rx, ry, 1500, 'honeydew-skin');
      art.dots(
        flecks.filter(() => fr() < 0.72).map(([x, y]) => [x, y]),
        art.u(0.45),
        '#FBFAE4',
        { opacity: 0.5 },
      );
      art.dots(
        flecks.filter(() => fr() < 0.2).map(([x, y]) => [x + art.u(0.6), y + art.u(0.4)]),
        art.u(0.4),
        '#8C9A52',
        { opacity: 0.32 },
      );
      // A few faint fine lines, wandering roughly from the stem end round the fruit.
      const rnd = random('honeydew-lines');
      const lines = [];
      for (let i = 0; i < 16 && lines.length < 11; i++) {
        const lat0 = 58 - rnd() * 105;
        const lon0 = -78 + rnd() * 156;
        const len = 14 + rnd() * 24;
        const swing = (rnd() - 0.5) * 50;
        const pts = [];
        for (let j = 0; j <= 7; j++) {
          const f = j / 7;
          pts.push(b.at(lat0 - len * f, lon0 + swing * f * f * 0.4 + Math.sin(f * 7 + i) * 1.6));
        }
        if (pts.some(([, , z]) => z < 0.2)) continue;
        lines.push(pts);
        // Now and then a short branch off to the side.
        if (rnd() < 0.5) {
          const m = pts[3];
          const branch = [m, b.at(lat0 - len * 0.5 - 6, lon0 + (rnd() < 0.5 ? -7 : 7)), b.at(lat0 - len * 0.5 - 11, lon0 + (rnd() < 0.5 ? -9 : 9))];
          if (branch.every(([, , z]) => z > 0.2)) lines.push(branch);
        }
      }
      for (const pts of lines) art.ink(smoothOpen(pts.map(([x, y]) => [x, y])), { width: 1, color: vivid('#99A05E'), double: false, roughness: 0.6, wobblePx: 1, opacity: 0.5 });
    },
  });
  // Light bounced back off the palm along the lower right.
  rimLight(art, d, ovalEdge(cx, cy, rx, ry, { angle: turn, inset: art.u(3.2) }), '#F7F4C6', { opacity: 0.75, widthPx: 3 });
  art.ink(d, { width: 2.4 });
  // A soft satin sheen: a wide glow and a gleam.
  blush(art, cx - rx * 0.4, cy - ry * 0.4, rx * 0.3, ry * 0.22, '#FFFFFF', { opacity: 0.07, steps: 5, angle: -30 });
  art.highlight(smoothOpen([[cx - rx * 0.75, cy + ry * 0.12], [cx - rx * 0.75, cy - ry * 0.3], [cx - rx * 0.47, cy - ry * 0.63]]), { widthPx: 4, opacity: 0.85 });
  art.highlight(smoothOpen([[cx - rx * 0.72, cy + ry * 0.28], [cx - rx * 0.67, cy + ry * 0.4]]), { widthPx: 3, opacity: 0.6 });
  // The stem scar: a corky little dimple with a dry stub, seen a little from above.
  const r = rx * 0.1;
  const squash = Math.sin(b.tilt);
  const ov = (f, dx = 0, dy = 0) => turnedOval(...rotatePoint([sx + dx, sy + dy], sx, sy, turn), r * f, r * f * squash, turn);
  blush(art, sx, sy, r * 2.4, r * 2.4 * squash, '#A2A86C', { opacity: 0.12, steps: 4, angle: turn, inner: 0.45 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const p1 = rotatePoint([sx + Math.cos(a) * r * 1.15, sy + Math.sin(a) * r * 1.15 * squash], sx, sy, turn);
    const p2 = rotatePoint([sx + Math.cos(a) * r * 1.9, sy + Math.sin(a) * r * 1.9 * squash], sx, sy, turn);
    art.ink(`M ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]}`, { width: 0.9, color: vivid('#8F915A'), double: false, opacity: 0.5 });
  }
  art.fill(ov(1), '#BDB27E');
  art.clipped(ov(1), () => art.fill(ov(0.9, r * 0.15, r * 0.25 * squash), '#958A58', { opacity: 0.6 }));
  const crnd = random('honeydew-cork');
  const cork = [];
  for (let i = 0; i < 9; i++) {
    const a = crnd() * Math.PI * 2;
    const q = Math.sqrt(crnd()) * 0.75;
    cork.push(rotatePoint([sx + Math.cos(a) * r * q, sy + Math.sin(a) * r * q * squash], sx, sy, turn));
  }
  art.dots(cork, art.u(0.8), '#6E6438', { opacity: 0.7 });
  art.ink(ov(1), { width: 1.4, double: false, color: INK, opacity: 0.85 });
  art.highlight(smoothOpen([rotatePoint([sx - r * 0.9, sy + r * squash * 0.55], sx, sy, turn), rotatePoint([sx, sy + r * squash * 1.3], sx, sy, turn), rotatePoint([sx + r * 0.85, sy + r * squash * 0.65], sx, sy, turn)]), { widthPx: 2, opacity: 0.75 });
  art.transformed(`rotate(${turn} ${sx} ${sy})`, () => cutStem(art, sx, sy + art.u(1), r * 0.9, Math.max(art.u(4.5), r * 0.5), '#8E7D4C', 0.25, { face: '#C9B98A', ridges: 1 }));
}

// ---------- Hand of bananas: two rows of Cavendish fingers fanned from one crown ----------

const BANANA = {
  fill: '#F6D24A',
  shadow: '#D9A82C',
  lit: '#FCE88A',
  rim: '#FFF0A6',
  ridge: '#B8862A',
  hatch: '#B8862A',
  freckle: '#7A5426',
  tip: '#4A3A28',
  neck: '#8F8F3E',
  green: '#B4C447',
  crown: '#7E7C3A',
  cut: '#DCCF95',
};

/** A finger's centreline: from (x, y) heading `dir` (deg; 0 = down, positive swings right), turning by `turn` over `len`. */
function spine({ x, y, dir, turn, len }, steps = 48) {
  const pts = [];
  let px = x;
  let py = y;
  for (let i = 0; i <= steps; i++) {
    const a = rad(dir + (turn * i) / steps);
    pts.push({ x: px, y: py, a });
    px += (Math.sin(a) * len) / steps;
    py += (Math.cos(a) * len) / steps;
  }
  return pts;
}

function spineAt(pts, s) {
  const f = clamp(s, 0, 1) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const k = f - i;
  const a = pts[i];
  const b = pts[i + 1];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: a.a + (b.a - a.a) * k };
}

export function handOfBananas(art, { cx, cy, L, W }) {
  const B = BANANA;
  // Laid out in millimetres round the crown at (0, 0), then fitted to L × W
  // (a hand this size has fingers about 22 cm long and 4 cm thick).
  const width = 35; // a finger's thickness
  const neckLen = 26;
  const bodyLen = 192;
  const turn = 38; // how far each finger curves between stem end and tip, deg
  const tilt = 12; // the whole hand turned clockwise, so the fan stands upright
  // Each finger: where it leaves the crown, which way it heads (deg; 0 = down,
  // positive = toward the right) and its length. The back row sits between
  // the front fingers and reaches a little further, so its tips peek out.
  const back = [
    { x: -14, y: -1, dir: -21, len: 1.05 },
    { x: 0, y: -2, dir: -7, len: 1.08 },
    { x: 14, y: -1, dir: 7, len: 1.05 },
  ];
  const front = [
    { x: -21, y: 4, dir: -28, len: 0.95 },
    { x: -7, y: 6, dir: -14, len: 1 },
    { x: 7, y: 6, dir: 0, len: 1 },
    { x: 21, y: 4, dir: 14, len: 0.95 },
  ];
  const fingers = [...back.map((f) => ({ ...f, row: 'back' })), ...front.map((f) => ({ ...f, row: 'front' }))].map((f, i) => {
    const len = (neckLen + bodyLen) * f.len;
    const [x, y] = rotatePoint([f.x, f.y], 0, 0, tilt);
    return { ...f, id: i, s0: neckLen / len, spine: spine({ x, y, dir: f.dir - tilt, turn, len }) };
  });
  // Plump, with a narrowing shoulder at the stem end and a blunt tip.
  const half = (u) => (width / 2) * (0.4 + 0.6 * smoothstep(0, 0.3, u)) * (1 - 0.45 * smoothstep(0.74, 1, u));
  const onBody = (f, u, sigma) => {
    const p = spineAt(f.spine, f.s0 + u * (1 - f.s0));
    const h = half(clamp(u, 0, 1));
    return [p.x + sigma * h * Math.cos(p.a), p.y - sigma * h * Math.sin(p.a)];
  };
  const along = (f, s, ext) => {
    const p = spineAt(f.spine, s);
    return [p.x + Math.sin(p.a) * ext, p.y + Math.cos(p.a) * ext];
  };
  const outlinePts = (f) => {
    const n = 22;
    const left = [];
    const right = [];
    for (let i = 0; i <= n; i++) {
      left.push(onBody(f, i / n, -1));
      right.push(onBody(f, i / n, 1));
    }
    return [along(f, f.s0, -half(0) * 0.5), ...left, along(f, 1, half(1) * 0.75), ...right.reverse()];
  };
  // The stem ends: short, thick and green-brown, flaring a little into the crown.
  const neckSide = (f, sigma) => {
    const out = [];
    for (let i = 0; i <= 6; i++) {
      const s = ((f.s0 + 0.06) * i) / 6;
      const p = spineAt(f.spine, s);
      const h = (width / 2) * (0.44 - 0.1 * smoothstep(0, f.s0, s)) * sigma;
      out.push([p.x + h * Math.cos(p.a), p.y - h * Math.sin(p.a)]);
    }
    return out;
  };
  const neckPts = (f) => [...neckSide(f, -1), ...neckSide(f, 1).reverse()];
  // The crown: a curved piece of the bunch's stalk, cut through at both ends,
  // that every stem end grows from.
  const crownTop = (x) => -9 - 6 * Math.cos((x / 31) * (Math.PI / 2));
  const crownBottom = (x) => 10 - 5 * Math.cos((x / 31) * (Math.PI / 2));
  const crownPts = [];
  for (let i = 0; i <= 10; i++) {
    const x = -29 + i * 5.8;
    crownPts.push([x, crownTop(x)]);
  }
  for (let i = 10; i >= 0; i--) {
    const x = -29 + i * 5.8;
    crownPts.push([x, crownBottom(x)]);
  }
  const tiltPt = (p) => rotatePoint(p, 0, 0, tilt);
  // Fit the whole hand into L × W, centred on (cx, cy).
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of [...fingers.flatMap(outlinePts), ...crownPts.map(tiltPt)]) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const k = Math.min(W / (maxX - minX), L / (maxY - minY));
  const mx = (minX + maxX) / 2;
  const my = (minY + maxY) / 2;
  const M = ([x, y]) => [cx + (x - mx) * k, cy + (y - my) * k];
  const C = (p) => M(tiltPt(p)); // a point of the crown's own drawing
  /** A strip along a finger between two lines across it (sigma, -1 … 1 edge to edge). */
  const band = (f, s1, s2, u1 = -0.08, u2 = 1.08) => {
    const a = [];
    const b = [];
    for (let i = 0; i <= 16; i++) {
      const u = u1 + ((u2 - u1) * i) / 16;
      a.push(M(onBody(f, u, s1)));
      b.push(M(onBody(f, u, s2)));
    }
    return smoothClosed([...a, ...b.reverse()]);
  };
  const lengthwise = (f, sigma, u1 = 0.05, u2 = 0.93) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(M(onBody(f, u1 + ((u2 - u1) * i) / 10, sigma)));
    return smoothOpen(pts);
  };
  // Which edge of a finger faces the light (upper left), as a sign of sigma.
  const litSide = (f) => {
    const p = spineAt(f.spine, 0.55);
    return -Math.cos(p.a) + Math.sin(p.a) > 0 ? 1 : -1;
  };
  const drawFinger = (f, dim) => {
    const d = smoothClosed(outlinePts(f).map(M));
    const lit = litSide(f);
    const dark = -lit;
    art.body(d, { fill: B.fill, outline: false });
    art.clipped(d, () => {
      // Green lingers toward the stem end, fading out down the finger.
      for (const [u, o] of [
        [0.24, 0.12],
        [0.17, 0.14],
        [0.11, 0.16],
        [0.06, 0.2],
      ])
        art.fill(band(f, -1.2, 1.2, -0.1, u), B.green, { opacity: o });
      // Round in section: shadow down the far edge, with a softer half-tone
      // before it, and light down the near one.
      art.fill(band(f, dark * -0.12, dark * 1.2), B.shadow, { opacity: 0.16 });
      art.fill(band(f, dark * 0.2, dark * 1.2), B.shadow, { opacity: 0.45 });
      art.hatch(band(f, dark * 0.55, dark * 1.2), B.hatch, { angle: -50, gapPx: 3.6, opacity: 0.4 });
      art.fill(band(f, lit * 0.3, lit * 0.85, 0.12, 0.84), B.lit, { opacity: 0.65 });
      // Fine lengthwise lines between the ridges.
      for (const sg of [lit * 0.66, lit * 0.1, dark * 0.55]) art.ink(lengthwise(f, sg, 0.12, 0.88), { width: 0.8, color: vivid(B.ridge), double: false, roughness: 0.5, opacity: 0.3 });
      // A few tiny sugar freckles, as on a ripe banana.
      const fr = random(`banana-freckles-${f.id}`);
      const freckles = [];
      for (let i = 0; i < 9; i++) freckles.push(M(onBody(f, 0.25 + fr() * 0.6, (fr() * 2 - 1) * 0.75)));
      art.dots(freckles, art.u(0.8), B.freckle, { opacity: 0.45 });
      // The dark blossom end.
      const [tx, ty] = M(along(f, 1, half(1) * 0.5));
      art.fill(turnedOval(tx, ty, half(1) * k * 0.95, half(1) * k * 0.55, (-spineAt(f.spine, 1).a * 180) / Math.PI), B.tip);
      // Light bounced back from the next finger along the shadow edge.
      const rim = [];
      for (let i = 0; i <= 12; i++) rim.push(M(onBody(f, 0.1 + i * 0.07, dark * 0.84)));
      art.ink(smoothOpen(rim), { width: 2, color: vivid(B.rim), double: false, roughness: 0.4, wobblePx: 0.6, opacity: 0.55 });
      if (dim) art.fill(d, '#9C6A1E', { opacity: dim });
    });
    // A ridge runs the length of the finger.
    art.ink(lengthwise(f, dark * 0.2), { width: 1.3, color: vivid(B.ridge), double: false, opacity: 0.75 });
    art.ink(d, { width: 2.3 });
    if (!dim) {
      const shine = [];
      for (let i = 0; i <= 5; i++) shine.push(M(onBody(f, 0.22 + i * 0.08, lit * 0.56)));
      art.highlight(smoothOpen(shine), { widthPx: 2.8, opacity: 0.8 });
    }
  };
  const drawNeck = (f) => {
    const d = smoothClosed(neckPts(f).map(M));
    art.fill(d, B.neck);
    const p = spineAt(f.spine, f.s0 * 0.5);
    const off = width * 0.3 * k * -litSide(f);
    art.clipped(d, () => {
      art.transformed(`translate(${Math.cos(p.a) * off} ${-Math.sin(p.a) * off})`, () => art.fill(d, '#5F5420', { opacity: 0.5 }));
      // Fibrous ridges down the stem end.
      for (const sg of [-0.35, 0.3]) {
        const line = neckSide(f, sg).map(M);
        art.ink(smoothOpen(line), { width: 0.9, color: vivid('#4E4A1C'), double: false, opacity: 0.45 });
      }
    });
    art.ink(d, { width: 1.8 });
  };
  const backRow = fingers.filter((f) => f.row === 'back');
  const frontRow = fingers.filter((f) => f.row === 'front');
  // Each stem end goes down first, so the finger's own shoulder closes over it.
  for (const f of backRow) {
    drawNeck(f);
    drawFinger(f, 0.24);
  }
  // Front row: the outer fingers first, the middle ones over them.
  for (const i of [0, 3, 1, 2]) {
    drawNeck(frontRow[i]);
    drawFinger(frontRow[i], 0);
  }
  // The crown.
  const crown = smoothClosed(crownPts.map(C));
  art.body(crown, { fill: B.crown, outline: false });
  const [ccx, ccy] = C([0, 0]);
  art.clipped(crown, () => {
    art.shadowFill(crown, '#4F4E1E', { except: ellipse(ccx - 9 * k, ccy - 7 * k, 30 * k, 11 * k), opacity: 0.5 });
    art.hatch(crown, '#3A3414', { angle: -50, gapPx: 3.2, opacity: 0.35, except: ellipse(ccx - 6 * k, ccy - 5 * k, 34 * k, 13 * k) });
    // Its top was sliced flat when the hand was cut from the bunch: a pale, lit edge.
    const top = [];
    for (let i = 0; i <= 10; i++) top.push(C([-28 + i * 5.6, crownTop(-28 + i * 5.6) + 2.2]));
    art.ink(smoothOpen(top), { width: 3, color: vivid('#C4BE7A'), double: false, roughness: 0.4, opacity: 0.8 });
    // Coarse fibres running down into the stem ends.
    const frnd = random('banana-crown-fibres');
    for (let i = 0; i < 9; i++) {
      const x = -24 + i * 6 + (frnd() - 0.5) * 3;
      art.ink(smoothOpen([C([x, crownTop(x) + 4 + frnd() * 2]), C([x + 1.2, 2]), C([x + 0.5 + (x / 26) * 3, crownBottom(x) + 1])]), { width: 1, color: vivid('#3E3818'), double: false, opacity: 0.4 });
    }
  });
  art.ink(crown, { width: 2.3 });
  // The two cut ends, where the crown was sliced from its neighbours: pale
  // and fibrous, the left one facing the light, the right one in shade.
  for (const [x, face, ring] of [
    [-29, B.cut, '#A49456'],
    [29, '#B5A86C', '#857A44'],
  ]) {
    const y0 = (crownTop(x) + crownBottom(x)) / 2;
    const rh = (crownBottom(x) - crownTop(x)) / 2;
    const [ex, ey] = C([x, y0]);
    const lean = tilt + (x < 0 ? 16 : -16);
    const end = turnedOval(ex, ey, 3.6 * k, rh * k * 1.02, lean);
    art.fill(end, face);
    art.clipped(end, () => art.fill(turnedOval(ex + (x < 0 ? 1 : -1) * 1.2 * k, ey + 1.2 * k, 2.8 * k, rh * k * 0.85, lean), ring, { opacity: 0.45 }));
    const drnd = random(`banana-cut-${x}`);
    const pits = [];
    for (let i = 0; i < 7; i++) pits.push(rotatePoint([ex + (drnd() * 2 - 1) * 1.8 * k, ey + (drnd() * 2 - 1) * rh * 0.7 * k], ex, ey, lean));
    art.dots(pits, art.u(0.8), '#6A5C2C', { opacity: 0.8 });
    art.ink(end, { width: 1.5 });
  }
}

// ---------- Small jackfruit: yellow-green, covered in little pointed bumps ----------

/**
 * A honeycomb of little pyramids wrapped over an oval: cells about `cell` mm
 * across in the middle of the face, shrinking toward the rim as the surface
 * turns away. Returns the walls as one path, the cells, and the facets of
 * each bump that face toward the light (upper left) and away from it.
 */
function hexNet(cx, cy, rx, ry, { cell, angle = 0, jitter = 0.16, wrap = 1.25, reach = 1.12, seed = 'hex' }) {
  const mag = wrap / Math.sin(wrap);
  const side = cell / mag / Math.sqrt(3);
  const w = side * Math.sqrt(3);
  const h = side * 1.5;
  const project = (X, Y) => {
    const u = X / rx;
    const v = Y / ry;
    const dist = Math.hypot(u, v);
    const f = dist < 1e-9 ? wrap / Math.sin(wrap) : Math.sin(Math.min(dist * wrap, Math.PI / 2)) / Math.sin(wrap) / dist;
    const p = rotatePoint([cx + u * f * rx, cy + v * f * ry], cx, cy, angle);
    return { x: p[0], y: p[1], u, v, dist };
  };
  const vertices = new Map();
  const vertex = (X, Y) => {
    const key = `${Math.round(X / (w / 2))},${Math.round(Y / (side / 2))}`;
    let v = vertices.get(key);
    if (!v) {
      const r = random(`${seed}:${key}`);
      v = { key, ...project(X + (r() * 2 - 1) * jitter * side, Y + (r() * 2 - 1) * jitter * side) };
      vertices.set(key, v);
    }
    return v;
  };
  const walls = new Map();
  const cells = [];
  const rows = Math.ceil((reach * ry) / h) + 1;
  const cols = Math.ceil((reach * rx) / w) + 1;
  for (let r = -rows; r <= rows; r++) {
    for (let c = -cols; c <= cols; c++) {
      const X0 = (c + (r & 1 ? 0.5 : 0)) * w;
      const Y0 = r * h;
      const centre = project(X0, Y0);
      if (centre.dist > reach) continue;
      const ring = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        ring.push(vertex(X0 + side * Math.cos(a), Y0 + side * Math.sin(a)));
      }
      cells.push({ centre, ring, key: `${r},${c}` });
      for (let i = 0; i < 6; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % 6];
        const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
        if (!walls.has(key)) walls.set(key, [a, b]);
      }
    }
  }
  const tri = (p, a, b) => `M ${p.x} ${p.y} L ${a.x} ${a.y} L ${b.x} ${b.y} Z`;
  return {
    cells,
    walls: (keep = () => true) =>
      [...walls.values()]
        .filter(([a, b]) => keep(a) && keep(b))
        .map(([a, b]) => `M ${a.x} ${a.y} L ${b.x} ${b.y}`)
        .join(' '),
    // Vertices run clockwise from the top: the faces between 4-5 and 5-0 look up-left, 1-2 and 2-3 down-right.
    litFacets: (keep) =>
      cells
        .filter(keep)
        .map(({ centre: c, ring: q }) => `${tri(c, q[4], q[5])} ${tri(c, q[5], q[0])}`)
        .join(' '),
    darkFacets: (keep) =>
      cells
        .filter(keep)
        .map(({ centre: c, ring: q }) => `${tri(c, q[1], q[2])} ${tri(c, q[2], q[3])}`)
        .join(' '),
  };
}

export function smallJackfruit(art, { cx, cy, L, W }) {
  const angle = 12;
  const rx = W / 2;
  const ry = L / 2;
  const cell = 8.6;
  const at = (u, v) => rotatePoint([cx + u * rx, cy + v * ry], cx, cy, angle);
  // A slightly lumpy oval whose edge rises into little points.
  const rnd = random('jackfruit-rim');
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const nb = Math.round((Math.PI * (rx + ry)) / (cell * 0.9));
  const rim = [];
  for (let i = 0; i < nb * 4; i++) {
    const a = (i / (nb * 4)) * Math.PI * 2 - Math.PI / 2;
    const top = (1 - Math.sin(a)) / 2;
    const lump = 1 + 0.018 * Math.sin(3 * a + ph[0]) + 0.012 * Math.sin(5 * a + ph[1]) + 0.008 * Math.sin(2 * a + ph[2]);
    const point = 1 + 0.02 * (0.5 - Math.abs(Math.sin(((i % 4) / 4) * Math.PI)));
    const width = 1 - 0.05 * (top - 0.5);
    rim.push(rotatePoint([cx + Math.cos(a) * rx * width * lump * point, cy + Math.sin(a) * ry * lump * point], cx, cy, angle));
  }
  const d = smoothClosed(rim);
  const net = hexNet(cx, cy, rx * 0.99, ry * 0.99, { cell, angle, seed: 'jackfruit-net' });
  // The stalk scar on top: smooth skin round the stalk, where no bumps grow.
  const [ax, ay] = at(0.02, -0.965);
  const scarR = W * 0.11;
  const clearOfScar = (p) => Math.hypot(p.x - ax, (p.y - ay) * 1.6) > scarR * 1.05;
  const facing = (c) => c.centre.dist < 1.02 && clearOfScar(c.centre);
  const tone = (c) => random(`jack-${c.key}`)() < 0.5;
  shadedBody(art, d, {
    fill: '#BCC24C',
    shadow: '#76872C',
    lit: '#ECE896',
    cx,
    cy,
    rx,
    ry,
    angle,
    softLit: true,
    beneath: () => {
      // Natural color: ripening gold up on the shoulder, fresher green low on
      // the far side, a warmer patch, and a couple of small brown scuffs.
      blotch(art, ...at(-0.35, -0.38), rx * 0.62, ry * 0.42, '#E7C845', { opacity: 0.12, angle, seed: 'jack-gold' });
      blotch(art, ...at(0.42, 0.42), rx * 0.7, ry * 0.5, '#8EAA36', { opacity: 0.13, angle, seed: 'jack-green' });
      blotch(art, ...at(-0.3, 0.5), rx * 0.34, ry * 0.22, '#D8B642', { opacity: 0.12, angle: angle + 30, seed: 'jack-warm' });
      blotch(art, ...at(0.38, -0.3), rx * 0.3, ry * 0.2, '#A3B23C', { opacity: 0.12, angle: angle - 20, seed: 'jack-mid' });
      blotch(art, ...at(0.22, 0.12), rx * 0.06, ry * 0.045, '#8A6A2C', { opacity: 0.22, steps: 4, angle, seed: 'jack-scuff-1' });
      blotch(art, ...at(-0.5, 0.2), rx * 0.035, ry * 0.03, '#8A6A2C', { opacity: 0.22, steps: 3, angle, seed: 'jack-scuff-2' });
      // Each bump a little pyramid: faces down-right in shade, up-left catching light.
      // Two tones, so the bumps don't look stamped.
      art.fill(net.darkFacets((c) => facing(c) && tone(c)), '#687A22', { opacity: 0.5, roughness: 0.25 });
      art.fill(net.darkFacets((c) => facing(c) && !tone(c)), '#687A22', { opacity: 0.36, roughness: 0.25 });
      art.fill(net.litFacets((c) => facing(c) && tone(c)), '#F4F1AA', { opacity: 0.36, roughness: 0.25 });
      art.fill(net.litFacets((c) => facing(c) && !tone(c)), '#F7EE9C', { opacity: 0.5, roughness: 0.25 });
      art.ink(net.walls(clearOfScar), { width: 0.9, color: vivid('#56621E'), double: false, roughness: 0.35, wobblePx: 0.5, opacity: 0.55 });
      // The point of each bump.
      art.dots(
        net.cells.filter(facing).map(({ centre }) => [centre.x + art.u(0.2), centre.y + art.u(0.2)]),
        art.u(0.8),
        '#465014',
        { opacity: 0.75 },
      );
      // The scar itself: smooth, a little sunken, with a ring where the stalk let go.
      const scar = turnedOval(ax, ay + scarR * 0.2, scarR, scarR * 0.42, angle);
      art.fill(scar, '#A9B246', { opacity: 0.9 });
      art.ink(turnedOval(ax, ay + scarR * 0.2, scarR * 0.92, scarR * 0.38, angle), { width: 1.1, color: vivid('#5A6420'), double: false, opacity: 0.6 });
    },
  });
  // Light bounced back off the palm along the lower right.
  rimLight(art, d, ovalEdge(cx, cy, rx, ry, { angle, inset: art.u(3.4) }), '#E3EA8A', { opacity: 0.7 });
  art.ink(d, { width: 2.4 });
  // Glints on the bumps where the light falls, and a soft gleam.
  const glints = net.cells.filter(({ centre: c }) => c.dist < 0.95 && c.u < -0.25 && c.v < 0.1 && c.v > -0.75 && c.u * 0.8 + c.v * 0.5 < -0.45);
  art.dots(
    glints.map(({ centre: c }) => [c.x - art.u(1.1), c.y - art.u(1.1)]),
    art.u(0.9),
    '#FFFFFF',
    { opacity: 0.6 },
  );
  art.highlight(smoothOpen([at(-0.8, 0.12), at(-0.78, -0.3), at(-0.5, -0.66)]), { opacity: 0.55 });
  // A thick, fibrous stalk with a collar where it joins, its cut end beaded
  // with a drop of the fruit's milky latex.
  art.transformed(`rotate(${angle} ${ax} ${ay})`, () => {
    const sw = W * 0.12;
    const sl = L * 0.1;
    const lean = sw * 0.35;
    const collar = ellipse(ax, ay + sw * 0.12, sw * 0.78, sw * 0.27);
    art.fill(collar, '#6E7A2C');
    art.ink(collar, { width: 1.6 });
    const stalk = `M ${ax - sw * 0.62} ${ay + sw * 0.1} C ${ax - sw * 0.5} ${ay - sl * 0.35}, ${ax - sw * 0.48 + lean * 0.4} ${ay - sl * 0.75}, ${ax - sw * 0.42 + lean} ${ay - sl} L ${ax + sw * 0.42 + lean} ${ay - sl + sw * 0.08} C ${ax + sw * 0.5 + lean * 0.4} ${ay - sl * 0.7}, ${ax + sw * 0.52} ${ay - sl * 0.3}, ${ax + sw * 0.62} ${ay + sw * 0.1} Z`;
    art.fill(stalk, '#7C8640');
    art.clipped(stalk, () => {
      art.fill(`M ${ax + sw * 0.05} ${ay + sw} L ${ax + sw * 0.1 + lean} ${ay - sl - sw} L ${ax + sw + lean} ${ay - sl - sw} L ${ax + sw} ${ay + sw} Z`, '#4C5420', { opacity: 0.45 });
      art.hatch(stalk, '#3A4014', { angle: -50, gapPx: 3, opacity: 0.35, except: `M ${ax - sw} ${ay + sw} L ${ax - sw + lean} ${ay - sl - sw} L ${ax + sw * 0.12 + lean} ${ay - sl - sw} L ${ax + sw * 0.12} ${ay + sw} Z` });
      for (const f of [-0.32, -0.08, 0.2, 0.4]) {
        art.ink(smoothOpen([[ax + sw * f * 1.15, ay + sw * 0.1], [ax + sw * f + lean * 0.45, ay - sl * 0.5], [ax + sw * f * 0.9 + lean, ay - sl * 0.98]]), { width: 1, color: vivid('#3E4416'), double: false, opacity: 0.5 });
      }
      // Bounced light down its shaded side.
      art.ink(smoothOpen([[ax + sw * 0.5, ay], [ax + sw * 0.44 + lean * 0.5, ay - sl * 0.5], [ax + sw * 0.36 + lean, ay - sl * 0.92]]), { width: 1.6, color: vivid('#B8C06A'), double: false, opacity: 0.6 });
    });
    art.ink(stalk, { width: 1.9 });
    const cut = turnedOval(ax + lean, ay - sl + sw * 0.04, sw * 0.42, sw * 0.17, 5);
    art.fill(cut, '#DCD5A4');
    art.dots([[ax + lean - sw * 0.06, ay - sl + sw * 0.03], [ax + lean + sw * 0.12, ay - sl + sw * 0.06], [ax + lean + sw * 0.02, ay - sl + sw * 0.08]], sw * 0.05, '#A79E62', { opacity: 0.9 });
    art.ink(cut, { width: 1.4 });
    // A bead of latex, white and glossy.
    const [lx, ly] = [ax + lean + sw * 0.18, ay - sl + sw * 0.02];
    const bead = ellipse(lx, ly, sw * 0.13, sw * 0.1);
    art.fill(bead, '#FFFFFF');
    art.ink(bead, { width: 1, double: false, opacity: 0.6 });
    art.dots([[lx - sw * 0.04, ly - sw * 0.03]], sw * 0.03, '#FFFFFF');
  });
}

// ---------- Sugar Baby watermelon: round, nearly black-green, faint stripes ----------

/**
 * A watermelon leaf: deeply cut into three rounded, wavy lobes, with pale
 * veins out to each lobe. Base at (x, y), pointing `angle` (deg, 0 = up).
 */
function melonLeaf(art, x, y, angle, len, color = '#5E9E4A') {
  const P = [
    [0, 0],
    [0.16, -0.05],
    [0.33, -0.08],
    [0.44, -0.06],
    [0.54, -0.14],
    [0.52, -0.25],
    [0.42, -0.32],
    [0.3, -0.33],
    [0.19, -0.37],
    [0.22, -0.47],
    [0.3, -0.55],
    [0.28, -0.67],
    [0.2, -0.76],
    [0.17, -0.87],
    [0.06, -0.98],
    [-0.07, -0.95],
    [-0.15, -0.84],
    [-0.24, -0.74],
    [-0.28, -0.62],
    [-0.22, -0.52],
    [-0.18, -0.42],
    [-0.27, -0.33],
    [-0.4, -0.33],
    [-0.51, -0.26],
    [-0.52, -0.15],
    [-0.42, -0.07],
    [-0.28, -0.06],
    [-0.13, -0.04],
  ];
  const put = ([u, v]) => rotatePoint([x + u * len, y + v * len], x, y, angle);
  const d = smoothClosed(P.map(put));
  art.fill(d, color);
  art.clipped(d, () => {
    // The far half of each lobe is shaded; the near half catches the light.
    art.fill(smoothClosed([[0.02, 0.05], [0.62, -0.08], [0.62, -0.45], [0.35, -0.8], [0.05, -1.05]].map(put)), shade(color, -0.3), { opacity: 0.38 });
    art.hatch(d, shade(color, -0.4), { opacity: 0.28, gapPx: 3.2, angle: angle + 60, except: smoothClosed([[-0.6, 0.1], [0.04, 0.1], [0.04, -1.1], [-0.6, -1.1]].map(put)) });
  });
  for (const tip of [
    [0.04, -0.93],
    [0.48, -0.2],
    [-0.47, -0.2],
  ]) {
    const mid = [tip[0] * 0.5 + 0.02, tip[1] * 0.5 - 0.02];
    art.ink(smoothOpen([put([0, -0.02]), put(mid), put(tip)]), { width: 1.1, color: vivid('#D6EAAA'), double: false, roughness: 0.4, opacity: 0.85 });
  }
  art.ink(d, { width: 1.8 });
}

export function sugarBabyWatermelon(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const turn = 8;
  // Seen a little from above, so the stripes gather toward the stem on top.
  const b = ball(cx, cy, rx, ry, { tilt: 30, turn });
  const d = oval(cx, cy, rx, ry, { points: 20, wobble: 0.008, seed: 'sugar-baby' });
  const SHADOW = '#122318';
  const STRIPE = '#16291A';
  const stripes = [];
  for (let k = 0; k < 16; k++) {
    const r = random(`sugar-baby-stripe-${k}`);
    const lon0 = (k * 360) / 16 + 6;
    const phase = r() * Math.PI * 2;
    const left = [];
    const right = [];
    const middle = [];
    for (let lat = 87; lat >= -87; lat -= 3) {
      const l = rad(lat);
      const wave = 2.6 * Math.sin(l * 10 + phase) + 1.2 * Math.sin(l * 23 + phase * 1.7);
      const hw = 5.2 + 1.4 * Math.sin(l * 4 + phase);
      left.push(b.onFace(lat, lon0 - hw + wave));
      right.push(b.onFace(lat, lon0 + hw + wave * 0.7 + 1.1 * Math.sin(l * 17 + phase)));
      middle.push(b.at(lat, lon0 + wave * 0.85));
    }
    stripes.push({ d: smoothClosed([...left, ...right.reverse()], 0.6), middle });
  }
  shadedBody(art, d, {
    fill: '#2C4B2F',
    shadow: SHADOW,
    lit: '#62905A',
    cx,
    cy,
    rx,
    ry,
    softLit: true,
    halfTone: 0.2,
    beneath: () => {
      // Faint, slightly darker stripes with wavy edges, running from the stem round the ball.
      for (const s of stripes) art.fill(s.d, STRIPE, { opacity: 0.5 });
      // Each with a fine darker vein down its middle.
      for (const s of stripes) {
        const runs = [];
        let run = [];
        for (const [x, y, z] of s.middle) {
          if (z > 0.12) run.push([x, y]);
          else if (run.length) {
            runs.push(run);
            run = [];
          }
        }
        if (run.length) runs.push(run);
        for (const r of runs) if (r.length > 2) art.ink(smoothOpen(r), { width: 0.9, color: vivid('#0F1F12'), double: false, roughness: 0.7, wobblePx: 0.8, opacity: 0.4 });
      }
      // A fine freckling of pale pores over the rind.
      const pores = faceScatter(cx, cy, rx, ry, 700, 'sugar-baby-pores', 0.96);
      art.dots(
        pores.map(([x, y]) => [x, y]),
        art.u(0.5),
        '#9CC48E',
        { opacity: 0.35 },
      );
    },
  });
  // The field spot, where it lay on the ground: creamy yellow and soft-edged,
  // round on the lower side. Drawn over the shading, so it stays pale.
  const spotLat = -24;
  const spotLon = 16;
  const sr = random('sugar-baby-spot');
  const radii = [];
  for (let j = 0; j < 16; j++) radii.push(1 + (sr() * 2 - 1) * 0.16);
  const spot = (f) =>
    smoothClosed(
      radii.map((q, j) => {
        const a = (j / 16) * Math.PI * 2;
        const lat = spotLat + Math.sin(a) * 15 * q * f;
        return b.onFace(lat, spotLon + (Math.cos(a) * 19 * q * f) / Math.cos(rad(lat)));
      }),
    );
  art.clipped(d, () => {
    for (const [f, o, c] of [
      [1.2, 0.14, '#B9C26E'],
      [1.08, 0.24, '#D9D488'],
      [0.95, 0.4, '#F0E3A0'],
      [0.8, 0.5, '#F4E8AC'],
      [0.6, 0.5, '#F7EDB8'],
    ])
      art.fill(spot(f), c, { opacity: o });
    // Mottled where it fades into the green, and lightly netted with fine cracks.
    const m = random('sugar-baby-mottle');
    const flecks = [];
    for (let i = 0; i < 36; i++) {
      const a = m() * Math.PI * 2;
      const q = 0.8 + m() * 0.4;
      const lat = spotLat + Math.sin(a) * 15 * q;
      const p = b.at(lat, spotLon + (Math.cos(a) * 19 * q) / Math.cos(rad(lat)));
      if (p[2] > 0.05) flecks.push([p[0], p[1]]);
    }
    art.dots(flecks, art.u(1.2), '#4E7A3C', { opacity: 0.3 });
    const cracks = [];
    for (let i = 0; i < 5; i++) {
      const lat = spotLat - 6 + m() * 12;
      const lon = spotLon - 10 + m() * 18;
      cracks.push(smoothOpen([b.at(lat, lon), b.at(lat + (m() - 0.5) * 6, lon + 4 + m() * 3), b.at(lat + (m() - 0.5) * 8, lon + 8 + m() * 4)].map(([x, y]) => [x, y])));
    }
    art.ink(cracks.join(' '), { width: 0.8, color: vivid('#C2AE62'), double: false, roughness: 0.6, opacity: 0.45 });
    // It is round on the shaded side too.
    art.shadowFill(spot(1.2), '#8A7A3A', { except: ellipse(cx - rx * 0.2, cy - ry * 0.22, rx * 0.86, ry * 0.84), opacity: 0.18 });
  });
  // Light bounced back off the palm, along the lower right.
  rimLight(art, d, ovalEdge(cx, cy, rx, ry, { inset: art.u(3.4) }), '#6FA166', { opacity: 0.8, widthPx: 3 });
  art.ink(d, { width: 2.4 });
  // A crisp, glossy gleam, broken where the curve turns, and a bright spot.
  art.highlight(`M ${cx - rx * 0.76} ${cy + ry * 0.1} Q ${cx - rx * 0.8} ${cy - ry * 0.32} ${cx - rx * 0.5} ${cy - ry * 0.6}`, { widthPx: 4.5, opacity: 0.9 });
  art.highlight(`M ${cx - rx * 0.73} ${cy + ry * 0.27} Q ${cx - rx * 0.7} ${cy + ry * 0.36} ${cx - rx * 0.65} ${cy + ry * 0.43}`, { widthPx: 3.4, opacity: 0.7 });
  art.highlight(`M ${cx - rx * 0.36} ${cy - ry * 0.74} Q ${cx - rx * 0.24} ${cy - ry * 0.79} ${cx - rx * 0.12} ${cy - ry * 0.8}`, { widthPx: 2.4, opacity: 0.55 });
  art.dots([[cx - rx * 0.34, cy - ry * 0.62]], art.u(2.3), '#FFFFFF', { opacity: 0.95 });
  // The stem end: a little sunken ring, a lobed leaf, a fine curly tendril,
  // and a short stem that curls over into a pig's tail.
  const [px, py] = b.at(90, 0);
  const squash = Math.sin(b.tilt);
  const pr = rx * 0.08;
  art.fill(turnedOval(px, py, pr * 1.7, pr * 1.7 * squash, turn), SHADOW, { opacity: 0.3 });
  const ring = turnedOval(px, py, pr, pr * squash, turn);
  art.fill(ring, '#5E7C3A');
  art.ink(ring, { width: 1.4, double: false });
  melonLeaf(art, px - pr * 0.6, py - pr * 0.2, -56, ry * 0.4, '#5FA04B');
  // Tendril: a thin green spring, coiling off to the right.
  const tendril = [];
  const t0 = [px + pr * 0.7, py - pr * 0.5];
  for (let i = 0; i <= 60; i++) {
    const f = i / 60;
    const a = f * Math.PI * 7;
    const rr = ry * 0.042 * (1 - f * 0.45);
    tendril.push([t0[0] + f * rx * 0.42 + Math.sin(a) * rr, t0[1] - ry * 0.03 - f * ry * 0.1 + (Math.cos(a) - 1) * rr * 0.8]);
  }
  tube(art, smoothOpen(tendril), '#86AE4E', 1.8, { edgePx: 1.8 });
  // The stem: a short stout neck that bends over and curls into an open pig's tail.
  const px2 = art.k * art.zoom; // display pixels per mm
  const top = [px + rx * 0.03, py - ry * 0.15];
  const cr = ry * 0.075;
  const tail = [top];
  for (let i = 1; i <= 22; i++) {
    const a = Math.PI + (i / 22) * Math.PI * 1.75;
    const rr = cr * (1 - (i / 22) * 0.35);
    tail.push([top[0] + cr + Math.cos(a) * rr, top[1] - Math.sin(a) * rr]);
  }
  tube(art, smoothOpen(tail), '#7BA046', Math.max(3.4, 3.6 * px2 * 0.9), { shine: smoothOpen(tail.slice(2, 9).map(([x, y]) => [x - art.u(0.8), y - art.u(0.6)])) });
  const neck = smoothOpen([[px, py - pr * 0.15], [px + rx * 0.006, py - ry * 0.08], [top[0] + art.u(0.5), top[1] + art.u(0.5)]]);
  tube(art, neck, '#7BA046', Math.max(5, 5.4 * px2 * 0.9), { shine: smoothOpen([[px - art.u(1.6), py - pr * 0.3], [px - art.u(1.4), py - ry * 0.09]]) });
}

// ---------- Index ----------

export const DRAWINGS = {
  'winter melon': winterMelon,
  'honeydew melon': honeydewMelon,
  'hand of bananas': handOfBananas,
  'small jackfruit': smallJackfruit,
  'Sugar Baby watermelon': sugarBabyWatermelon,
};

export const SIZES = {
  'winter melon': { lengthCm: 25, widthCm: 15 },
  'honeydew melon': { lengthCm: 19, widthCm: 18 },
  'hand of bananas': { lengthCm: 28, widthCm: 22 },
  'small jackfruit': { lengthCm: 24, widthCm: 19 },
  'Sugar Baby watermelon': { lengthCm: 19.2, widthCm: 19.2 },
};
