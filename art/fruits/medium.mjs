// Fruit drawings (medium). Each entry in DRAWINGS is keyed by the fruit's name
// and draws it at true size; SIZES gives the preview size (cm). See
// exemplars.mjs for the conventions and the house style.
//
// Same order as the exemplars: the body (cast shadow, color, shading), surface
// detail, a second, softer layer of shading with a rim of light bounced back
// off the palm, the ink outline, a highlight on the upper left, then stems,
// calyxes and leaves with their own fill and ink.

import { ellipse, random, rotatePoint, shade, smoothClosed, smoothOpen, ovalPoints } from '../kit.mjs';
import { stem } from './exemplars.mjs';

// ---------- Shared helpers ----------

const smoothstep = (a, b, t) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const rad = (deg) => (deg * Math.PI) / 180;

/** Where the light comes from: up and to the left (a unit vector; y points down). */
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

/** An outline (points, as for smoothClosed) moved `f` mm toward the light; negative moves it away. */
function towardLight(pts, f) {
  return smoothClosed(pts.map(([x, y]) => [x + LIGHT[0] * f, y + LIGHT[1] * f]));
}

/**
 * A fruit body: like art.body (which still gives the cast shadow and base
 * color) with the same shading, but its ovals turn with a tilted fruit.
 * `beneath` draws color and texture that the shading should fall across.
 * `softLit` lays the lit area down in two lighter steps, so its edge doesn't
 * cut across a skin of several colors. The ink outline is left to the caller,
 * after the surface detail.
 */
function shadedBody(art, d, { fill, shadow = shade(fill, -0.22), lit = shade(fill, 0.18), cx, cy, rx, ry, angle = 0, hatchShadow = true, softLit = false, beneath = null }) {
  art.body(d, { fill, outline: false });
  const ov = (dx, dy, a, b) => {
    const [x, y] = rotatePoint([cx + dx, cy + dy], cx, cy, angle);
    return turnedOval(x, y, a, b, angle);
  };
  art.clipped(d, () => {
    if (beneath) beneath();
    art.shadowFill(d, shadow, { except: ov(-rx * 0.2, -ry * 0.22, rx * 0.86, ry * 0.84), opacity: 0.45 });
    if (hatchShadow) art.hatch(d, shade(shadow, -0.2), { except: ov(-rx * 0.08, -ry * 0.1, rx * 0.95, ry * 0.93), opacity: 0.4, angle: -50 });
    if (softLit) {
      art.fill(ov(-rx * 0.3, -ry * 0.32, rx * 0.46, ry * 0.4), lit, { opacity: 0.35 });
      art.fill(ov(-rx * 0.35, -ry * 0.37, rx * 0.32, ry * 0.27), lit, { opacity: 0.4 });
    } else {
      art.fill(ov(-rx * 0.32, -ry * 0.34, rx * 0.42, ry * 0.36), lit, { opacity: 0.65 });
    }
  });
}

/**
 * The second, softer layer of shading, drawn over the surface detail: a core
 * shadow deepening in three soft steps toward the edge away from the light,
 * then a thin rim of light bounced back off the palm right along that edge.
 * `pts` is the outline (as for smoothClosed); `size` its half-width (mm).
 */
function depth(art, pts, { core, rim, size, coreOpacity = 0.12, rimOpacity = 0.55, rimPx = 3.2 }) {
  const d = smoothClosed(pts);
  for (const f of [0.12, 0.2, 0.3]) art.shadowFill(d, core, { except: towardLight(pts, size * f), opacity: coreOpacity });
  art.shadowFill(d, rim, { except: towardLight(pts, art.u(rimPx)), opacity: rimOpacity });
}

/** A thin lit edge on the side facing the light (leaves, sepals, stalks). */
function litEdge(art, pts, color, { px = 1.8, opacity = 0.55 } = {}) {
  art.shadowFill(smoothClosed(pts), color, { except: towardLight(pts, -art.u(px)), opacity });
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
  return { d: smoothClosed(pts), pts, half, axis, turn, local, meridian, at: (t, s, dy = 0) => turn(local(t, s, dy)) };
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

/** Groups dot specs ({ p, r }) by radius, rounded to quarter pixels, so same-sized dots share a group: [r, points][]. */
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

/** Little raised bumps: a dark underside to the lower right, a lit cap to the upper left. */
function bumps(art, list, { dark, light, darkOpacity = 0.45, lightOpacity = 0.6 }) {
  const groups = bySize(art, list);
  for (const [r, pts] of groups) art.dots(pts.map(([x, y]) => [x + r * 0.45, y + r * 0.55]), r, dark, { opacity: darkOpacity });
  for (const [r, pts] of groups) art.dots(pts.map(([x, y]) => [x - r * 0.25, y - r * 0.3]), r * 0.72, light, { opacity: lightOpacity });
}

/** Fine specks over a profile shape's face, minPx … maxPx display pixels in radius. */
function speckle(art, shape, count, seed, { minPx = 0.35, maxPx = 0.75, color, opacity = 0.5, t0 = 0.03, t1 = 0.97, theta = 80 }) {
  const rnd = random(`${seed}-size`);
  const list = scatter(shape, count, seed, { t0, t1, theta }).map(([x, y, , s]) => ({ p: [x, y], r: art.u(minPx + rnd() * (maxPx - minPx)) * Math.sqrt(1 - s * s * 0.5) }));
  for (const [r, pts] of bySize(art, list)) art.dots(pts, r, color, { opacity });
}

/** A small irregular blotch (a scuff, a sugar spot): radius r mm, flattened by `squash`. */
function blotch(x, y, r, rnd, squash = 0.75) {
  const pts = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rr = r * (0.65 + rnd() * 0.55);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash]);
  }
  return smoothClosed(pts);
}

/** A highlight through points given as [t, s] on a profile shape. */
function gleam(art, shape, ts, options = {}) {
  art.highlight(smoothOpen(ts.map(([t, s]) => shape.at(t, s))), options);
}

/** A ring where a stem joins the fruit: a darker collar with a lit upper-left edge. */
function stemCollar(art, x, y, rx, ry, angle, color) {
  const pts = ovalPoints(x, y, rx, ry, { points: 14, wobble: 0.08, rotate: angle, seed: 'collar' });
  const d = smoothClosed(pts);
  art.fill(d, color);
  litEdge(art, pts, shade(color, 0.45), { px: 1.4, opacity: 0.6 });
  art.ink(d, { width: 1.3 });
}

// ---------- Mangosteen: deep purple, glossy, under a fat green calyx ----------

/** The calyx: four thick, rounded sepals lying on the top of the fruit, and a stubby stem. */
function mangosteenCalyx(art, body, cx, cy, rx, ry) {
  // We look down on the fruit a little, so the top of it (and the calyx) faces us.
  const e = rad(30);
  const proj = (psi, beta, lift) => {
    const r = 1 + lift;
    const X = rx * r * Math.sin(psi) * Math.cos(beta);
    const Y = ry * r * Math.cos(psi);
    const Z = rx * r * Math.sin(psi) * Math.sin(beta);
    return [cx + X, cy - (Y * Math.cos(e) - Z * Math.sin(e))];
  };
  // A point on a sepal: u along it, v across (radians of arc in the plane at
  // the top), wrapped onto the fruit; the tips curl up a little.
  const onSepal = (alpha, lift, u, v) => {
    const px = u * Math.cos(alpha) - v * Math.sin(alpha);
    const pz = u * Math.sin(alpha) + v * Math.cos(alpha);
    return proj(Math.hypot(px, pz), Math.atan2(pz, px), lift + u * 0.08);
  };
  const lobe = [
    [0, -0.15],
    [0.18, -0.33],
    [0.4, -0.39],
    [0.58, -0.3],
    [0.66, 0],
    [0.58, 0.3],
    [0.4, 0.39],
    [0.18, 0.33],
    [0, 0.15],
  ];
  const sepalPts = (alpha, lift) => lobe.map(([u, v]) => onSepal(alpha, lift, u, v));
  const alphas = [57, 147, 237, 327].map(rad).sort((a, b) => Math.sin(a) - Math.sin(b));
  // The calyx's own soft shadow on the glossy skin.
  art.clipped(body, () =>
    faded(art, 0.4, () =>
      art.transformed(`translate(${art.u(3)} ${art.u(5)})`, () => {
        for (const a of alphas) art.fill(smoothClosed(sepalPts(a, 0.02)), '#1E0410');
      }),
    ),
  );
  const draw = (alpha) => {
    const under = smoothClosed(sepalPts(alpha, 0.02));
    const topPts = sepalPts(alpha, 0.11);
    const top = smoothClosed(topPts);
    art.fill(under, '#41622A');
    art.ink(under, { width: 1.6 });
    art.fill(top, '#74A046');
    art.clipped(top, () => {
      // Natural variation: the tips a little olive where they start to dry.
      const [tx, ty] = onSepal(alpha, 0.11, 0.62, 0);
      art.fill(ellipse(tx, ty, rx * 0.15, ry * 0.09), '#A9A04A', { opacity: 0.35 });
      const [lx, ly] = onSepal(alpha, 0.11, 0.3, 0);
      art.hatch(top, '#34501E', { angle: -50, gapPx: 3.2, opacity: 0.4, except: ellipse(lx - rx * 0.06, ly - ry * 0.05, rx * 0.22, ry * 0.14) });
      art.fill(ellipse(lx - rx * 0.05, ly - ry * 0.03, rx * 0.1, ry * 0.05), '#AACB6C', { opacity: 0.7 });
      // Fine veins fanning out from the base.
      for (const v of [-0.2, 0, 0.2]) {
        const vein = [0.08, 0.28, 0.48].map((u) => onSepal(alpha, 0.11, u, v * (u / 0.48)));
        art.ink(smoothOpen(vein), { width: 0.9, color: '#3A6424', double: false, opacity: 0.26, roughness: 0.6 });
      }
    });
    litEdge(art, topPts, '#CBE39A', { px: 1.8, opacity: 0.6 });
    art.ink(top, { width: 1.8 });
  };
  // Back to front: the sepals pointing away first, then the stem, then those facing us.
  for (const a of alphas.filter((a) => Math.sin(a) < 0)) draw(a);
  const [sx, sb] = proj(0, 0, 0.12);
  const rs = rx * 0.1;
  const k = Math.sin(e);
  const st = sb - ry * 0.2 * Math.cos(e);
  const stalk = `M ${sx - rs} ${sb} L ${sx - rs * 0.85} ${st} A ${rs * 0.85} ${rs * 0.85 * k} 0 0 1 ${sx + rs * 0.85} ${st} L ${sx + rs} ${sb} A ${rs} ${rs * k} 0 0 1 ${sx - rs} ${sb} Z`;
  art.fill(stalk, '#74703C');
  art.hatch(stalk, '#3F3A1E', { angle: -50, gapPx: 3, opacity: 0.4, except: `M ${sx - rs * 1.2} ${sb + rs} L ${sx - rs * 1.2} ${st - rs} L ${sx} ${st - rs} L ${sx} ${sb + rs} Z` });
  // Woody grain, and the cut end with its pale ring of wood.
  art.ink(`M ${sx - rs * 0.35} ${sb - rs * 0.2} L ${sx - rs * 0.3} ${st + rs * 0.5}`, { width: 0.9, color: '#4E4824', double: false, opacity: 0.5 });
  art.ink(`M ${sx + rs * 0.3} ${sb - rs * 0.1} L ${sx + rs * 0.28} ${st + rs * 0.6}`, { width: 0.9, color: '#4E4824', double: false, opacity: 0.5 });
  art.ink(stalk, { width: 1.8 });
  const cut = ellipse(sx, st, rs * 0.85, rs * 0.85 * k);
  art.fill(cut, '#C3AE74');
  art.fill(ellipse(sx, st, rs * 0.4, rs * 0.4 * k), '#9C8650', { opacity: 0.8 });
  art.ink(cut, { width: 1.3 });
  for (const a of alphas.filter((a) => Math.sin(a) >= 0)) draw(a);
}

export function mangosteen(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => 2 * Math.sqrt(t * (1 - t)), { n: 20, seed: 'mangosteen', wobble: 0.012 });
  shadedBody(art, shape.d, {
    fill: '#5A1838',
    shadow: '#34091F',
    lit: '#9A4264',
    cx,
    cy,
    rx,
    ry,
    beneath: () => {
      // Natural color variation: redder low on the fruit, a deeper violet under the calyx.
      blush(art, cx + rx * 0.2, cy + ry * 0.45, rx * 0.8, ry * 0.5, '#82284A', { opacity: 0.12 });
      blush(art, cx, cy - ry * 0.72, rx * 0.75, ry * 0.32, '#3F1240', { opacity: 0.12 });
      // A faint waxy bloom: very fine pale specks.
      speckle(art, shape, 200, 'mangosteen-bloom', { minPx: 0.3, maxPx: 0.5, color: '#D3A4C0', opacity: 0.16 });
      // A few small marks of dried yellow latex, common on the rind.
      const rnd = random('mangosteen-latex');
      for (const [x, y] of scatter(shape, 3, 'mangosteen-latex-spots', { t0: 0.5, t1: 0.88, theta: 50 })) {
        art.fill(blotch(x, y, art.u(1.6 + rnd() * 1.2), rnd), '#C49A4E', { opacity: 0.5 });
      }
    },
  });
  depth(art, shape.pts, { core: '#2A0618', rim: '#B85A86', size: rx, rimPx: 3.6, rimOpacity: 0.6 });
  art.ink(shape.d, { width: 2.4 });
  // A crisp gleam, broken where the curve turns, and a pinpoint of light.
  art.highlight(`M ${cx - rx * 0.74} ${cy + ry * 0.14} Q ${cx - rx * 0.78} ${cy - ry * 0.27} ${cx - rx * 0.52} ${cy - ry * 0.5}`, { widthPx: 4.5, opacity: 0.9 });
  art.highlight(`M ${cx - rx * 0.71} ${cy + ry * 0.3} Q ${cx - rx * 0.68} ${cy + ry * 0.38} ${cx - rx * 0.64} ${cy + ry * 0.44}`, { widthPx: 3.6, opacity: 0.75 });
  art.dots([[cx - rx * 0.42, cy - ry * 0.3]], art.u(1.5), '#FFFFFF', { opacity: 0.85 });
  mangosteenCalyx(art, shape.d, cx, cy, rx, ry);
}

// ---------- Guava: pale yellow-green, freckled, a dried crown at the blossom end ----------

/** A dried, star-shaped calyx crown in a little dimple, seen at an angle. */
function driedCrown(art, x, y, r, { squash = 0.55, angle = 0, n = 5, seed = 'crown', skin }) {
  const rnd = random(seed);
  const put = (dx, dy) => rotatePoint([x + dx, y + dy * squash], x, y, angle);
  // The dimple: its upper wall in shadow, its lower lip catching the light.
  blush(art, x, y - r * 0.05, r * 1.5, r * 1.5 * squash, shade(skin, -0.32), { opacity: 0.22, steps: 3, angle, inner: 0.6 });
  art.ink(smoothOpen([put(-r * 1.2, -r * 0.5), put(-r * 0.7, -r * 1.25), put(r * 0.2, -r * 1.45)]), { width: 1.2, color: shade(skin, -0.5), double: false, opacity: 0.45 });
  art.ink(smoothOpen([put(-r * 1.1, r * 0.75), put(-r * 0.3, r * 1.45), put(r * 0.7, r * 1.35)]), { width: 1.8, color: shade(skin, 0.4), double: false, opacity: 0.55 });
  // The dried sepals: a ragged, curling star, paler at the papery tips.
  const pts = [];
  const tips = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2 + (rnd() - 0.5) * 0.3;
    const rr = i % 2 === 0 ? r * (0.9 + rnd() * 0.3) : r * (0.36 + rnd() * 0.1);
    pts.push(put(Math.cos(a) * rr, Math.sin(a) * rr));
    if (i % 2 === 0) tips.push(put(Math.cos(a) * rr * 0.72, Math.sin(a) * rr * 0.72));
  }
  const star = smoothClosed(pts, 0.35);
  art.fill(star, '#76532F');
  art.dots(tips, r * 0.13, '#B8915E', { opacity: 0.8 });
  art.hatch(star, '#3E2A16', { angle: -50, gapPx: 2.4, opacity: 0.5 });
  art.ink(star, { width: 1.5 });
  art.fill(turnedOval(x - r * 0.04, y - r * 0.04, r * 0.3, r * 0.3 * squash, angle), '#2E2018', { opacity: 0.9 });
}

/**
 * A guava leaf: oblong with a blunt tip, a pale midrib and many straight,
 * parallel side veins, the blade puckered a little between them. Base at
 * (x, y), pointing at `angle` (deg, 0 = up, clockwise), `len` long (mm).
 */
function guavaLeaf(art, x, y, angle, len) {
  const half = len * 0.22;
  const bend = (u) => Math.sin(u * Math.PI) * len * 0.05;
  const put = (u, v) => rotatePoint([x + bend(u) + v, y - u * len], x, y, angle);
  const PROFILE = [
    [0.04, 0.24],
    [0.14, 0.62],
    [0.3, 0.9],
    [0.48, 1],
    [0.65, 0.96],
    [0.8, 0.78],
    [0.91, 0.5],
    [0.97, 0.22],
  ];
  const widthAt = (u) => {
    for (let i = 1; i < PROFILE.length; i++) {
      const [u0, h0] = PROFILE[i - 1];
      const [u1, h1] = PROFILE[i];
      if (u <= u1) return h0 + ((h1 - h0) * Math.max(0, u - u0)) / (u1 - u0);
    }
    return 0.1;
  };
  const side = (k) => PROFILE.map(([u, h]) => put(u, k * h * half));
  const pts = [put(0, 0), ...side(1), put(1, 0), ...side(-1).reverse()];
  const blade = smoothClosed(pts);
  // Its shadow on whatever lies beneath, down and to the right like the fruit's.
  art.transformed(`translate(${art.u(3)} ${art.u(4.5)})`, () => art.fill(blade, '#3B2A20', { opacity: 0.14 }));
  art.fill(blade, '#5FA84C');
  art.clipped(blade, () => {
    // Folded a little along the midrib: the far half turns from the light.
    art.fill(smoothClosed([put(-0.02, 0), ...side(1), put(1.02, 0)]), '#2F7A33', { opacity: 0.4 });
    art.fill(ellipse(...put(0.4, -half * 0.45), half * 0.5, len * 0.22), '#8CCB66', { opacity: 0.35 });
    art.hatch(blade, '#2A6A2C', { angle: angle + 60, gapPx: 3.4, opacity: 0.22 });
    // Parallel side veins sweeping toward the tip, each sunk into the puckered blade.
    for (let i = 0; i < 10; i++) {
      const u = 0.09 + i * 0.082;
      for (const k of [-1, 1]) {
        const reach = widthAt(u + 0.08) * 0.9;
        const vein = [put(u, 0), put(u + 0.04, k * half * reach * 0.5), put(u + 0.08, k * half * reach)];
        art.ink(smoothOpen(vein.map(([a, b]) => [a + art.u(0.9), b + art.u(1)])), { width: 0.8, color: '#245A24', double: false, opacity: 0.35, roughness: 0.5 });
        art.ink(smoothOpen(vein), { width: 1, color: '#CBE7A0', double: false, opacity: 0.75, roughness: 0.5 });
      }
    }
    art.ink(smoothOpen(Array.from({ length: 9 }, (_, i) => put((i / 8) * 0.95, 0))), { width: 1.7, color: '#D9F0B0', double: false, opacity: 0.9 });
  });
  litEdge(art, pts, '#B6DE8C', { px: 1.6, opacity: 0.5 });
  art.ink(blade, { width: 1.8 });
}

export function guava(art, { cx, cy, L, W }) {
  const angle = -10;
  const rx = W / 2;
  const ry = L / 2;
  const SKIN = '#CAD872';
  const shape = profileShape(cx, cy, L, W, (t) => 2 * Math.sqrt(t * (1 - t)) * (0.8 + 0.28 * t), { n: 22, angle, seed: 'guava', wobble: 0.02 });
  shadedBody(art, shape.d, {
    fill: SKIN,
    shadow: '#90A84A',
    lit: '#EEF4B4',
    cx,
    cy,
    rx,
    ry,
    angle,
    beneath: () => {
      // Ripening unevenly: a warm yellow flush on the sunny side, still green at the stem.
      blush(art, ...shape.at(0.45, -0.25), rx * 0.85, ry * 0.6, '#F2E48A', { opacity: 0.14, angle });
      blush(art, ...shape.at(0.06, 0.1), rx * 0.7, ry * 0.3, '#9DC458', { opacity: 0.12, angle });
      blush(art, ...shape.at(0.72, 0.55), rx * 0.4, ry * 0.25, '#F2B08E', { opacity: 0.07, steps: 4, angle });
      // A faintly bumpy skin dotted with pale lenticels.
      speckle(art, shape, 240, 'guava-lenticels', { minPx: 0.3, maxPx: 0.65, color: '#F7F9D8', opacity: 0.55 });
      // Small dark freckles of different sizes.
      const rnd = random('guava-freckle-size');
      for (const [x, y, , s] of scatter(shape, 95, 'guava-freckles', { t0: 0.05, t1: 0.95, theta: 80 })) {
        const r = art.u(0.45 + rnd() ** 2 * 1.1) * Math.sqrt(1 - s * s * 0.6);
        art.dots([[x, y]], r, rnd() < 0.65 ? '#55531F' : '#7A6834', { opacity: 0.55 + rnd() * 0.3 });
      }
    },
  });
  depth(art, shape.pts, { core: '#6F8A30', rim: '#F2F7C4', size: rx });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.48, -0.74],
    [0.3, -0.72],
    [0.17, -0.42],
  ]);
  // The blossom end turns toward us a little, showing its dried crown.
  driedCrown(art, ...shape.at(0.85, 0.08), rx * 0.25, { angle, seed: 'guava-crown', skin: SKIN });
  // A stub of stem at the narrow top, with one leaf.
  const [tx, ty] = shape.at(0.0, 0);
  const len = ry * 0.16;
  const [lx, ly] = rotatePoint([tx + len * 0.12, ty + art.u(2) - len * 0.9], tx, ty, angle);
  guavaLeaf(art, lx, ly, 40, L * 0.6);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => stem(art, tx, ty + art.u(2), len, Math.max(art.u(3.5), rx * 0.09), '#7A6A3A', 0.12));
}

// ---------- Avocado (Lula, a Florida avocado): pear-shaped, smooth, glossy green ----------

export function avocado(art, { cx, cy, L, W }) {
  const angle = 12;
  const rx = W / 2;
  const ry = L / 2;
  // A broad, rounded base narrowing to a short, blunt neck.
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.43) * Math.pow(1 - t, 0.47) * (0.52 + 0.48 * smoothstep(0.04, 0.55, t)), {
    n: 26,
    angle,
    seed: 'avocado',
    wobble: 0.012,
  });
  shadedBody(art, shape.d, {
    fill: '#44852F',
    shadow: '#285A20',
    lit: '#82BC58',
    cx,
    cy: cy + ry * 0.1,
    rx,
    ry: ry * 0.95,
    angle,
    beneath: () => {
      // Green all over when ripe: a little yellower where the sun falls, deeper toward the base.
      blush(art, ...shape.at(0.3, -0.35), rx * 0.7, ry * 0.4, '#8DC24E', { opacity: 0.12, angle });
      blush(art, ...shape.at(0.95, 0.25), rx * 1.1, ry * 0.55, '#2F6A2A', { opacity: 0.1, angle, inner: 0.3 });
      // Smooth, leathery skin: only a fine sheen of texture and faint pale lenticels.
      speckle(art, shape, 260, 'avocado-sheen', { minPx: 0.3, maxPx: 0.5, color: '#9FD07A', opacity: 0.22 });
      speckle(art, shape, 120, 'avocado-lenticels', { minPx: 0.4, maxPx: 0.7, color: '#E4EFAE', opacity: 0.55, t0: 0.08, t1: 0.95 });
    },
  });
  depth(art, shape.pts, { core: '#1E4A1A', rim: '#A8D884', size: rx });
  art.ink(shape.d, { width: 2.4 });
  // Glossy: a crisp gleam down the shoulder, a broken second stroke and a pinpoint.
  gleam(art, shape, [
    [0.6, -0.8],
    [0.45, -0.8],
    [0.3, -0.66],
  ], { widthPx: 4.5, opacity: 0.9 });
  gleam(art, shape, [
    [0.7, -0.76],
    [0.76, -0.7],
  ], { widthPx: 3.4, opacity: 0.7 });
  art.dots([shape.at(0.36, -0.42)], art.u(1.5), '#FFFFFF', { opacity: 0.85 });
  // A short woody stem in its little collar.
  const [tx, ty] = shape.at(0.0, 0);
  const sw = Math.max(art.u(5.5), rx * 0.14);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    stemCollar(art, tx, ty + art.u(1.5), sw * 0.85, sw * 0.38, 0, '#6E7A3A');
    stem(art, tx, ty + art.u(2), ry * 0.14, sw, '#98794A', 0.1);
    art.ink(`M ${tx - sw * 0.1} ${ty - ry * 0.03} L ${tx + ry * 0.01} ${ty - ry * 0.1}`, { width: 0.9, color: '#5E4A2C', double: false, opacity: 0.5 });
  });
}

// ---------- Cherimoya: a pale green heart covered in thumbprint scales ----------

export function cherimoya(art, { cx, cy, L, W }) {
  const angle = -6;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.34) * Math.pow(1 - t, 0.7), { n: 26, angle, seed: 'cherimoya', topDip: 0.035, wobble: 0.012 });
  shadedBody(art, shape.d, {
    fill: '#B8D28A',
    shadow: '#7E9C58',
    lit: '#DEEDB4',
    cx,
    cy: cy - ry * 0.08,
    rx,
    ry,
    angle,
    beneath: () => {
      // Natural variation: yellower on the sunny shoulder, a deeper green low down.
      blush(art, ...shape.at(0.3, -0.35), rx * 0.7, ry * 0.45, '#DCE89C', { opacity: 0.12, angle });
      blush(art, ...shape.at(0.82, 0.2), rx * 0.6, ry * 0.3, '#93B064', { opacity: 0.1, angle });
      // A fine, matte stipple over the skin.
      speckle(art, shape, 420, 'cherimoya-stipple', { minPx: 0.3, maxPx: 0.55, color: '#F0F7D2', opacity: 0.4 });
    },
  });
  // Overlapping U-shaped impressions, in staggered rows that wrap around the fruit.
  art.clipped(shape.d, () => {
    const rnd = random('cherimoya-scales');
    const rows = 12;
    const dTheta = 20;
    const tips = [];
    for (let r = 0; r < rows; r++) {
      const t = 0.06 + (r / (rows - 1)) * 0.88;
      const half = shape.half(t);
      for (let c = -5; c <= 5; c++) {
        const theta = c * dTheta + (r % 2 ? dTheta / 2 : 0);
        if (Math.abs(theta) > 86) continue;
        const s = Math.sin(rad(theta));
        const h = (0.88 / (rows - 1)) * L * (0.92 + rnd() * 0.16);
        const w = half * (Math.sin(rad(Math.min(90, theta + dTheta / 2))) - Math.sin(rad(Math.max(-90, theta - dTheta / 2)))) * (0.92 + rnd() * 0.14);
        const [x0, y0] = shape.local(t, s);
        const x = x0 + (rnd() - 0.5) * w * 0.08;
        const y = y0 + half * Math.cos(rad(theta)) * 0.08 + (rnd() - 0.5) * h * 0.1;
        const u = [
          [x - w * 0.5, y - h * 0.62],
          [x - w * 0.47, y + h * 0.05],
          [x - w * 0.28, y + h * 0.4],
          [x, y + h * 0.5],
          [x + w * 0.28, y + h * 0.4],
          [x + w * 0.47, y + h * 0.05],
          [x + w * 0.5, y - h * 0.62],
        ].map(shape.turn);
        // Some scale edges have browned a little, as they do on a ripening fruit.
        if (rnd() < 0.13) art.ink(smoothOpen(u.slice(1, 6)), { width: 2.4, color: '#A88A52', double: false, opacity: 0.4, roughness: 0.8 });
        art.ink(smoothOpen(u), { width: 1.25, color: '#56703A', double: false, opacity: 0.8, roughness: 0.8 });
        const rim = [
          [x - w * 0.3, y + h * 0.02],
          [x, y + h * 0.3],
          [x + w * 0.3, y + h * 0.02],
        ].map(shape.turn);
        art.ink(smoothOpen(rim), { width: 1.2, color: '#F0F7D0', double: false, opacity: 0.5, roughness: 0.6 });
        tips.push(shape.turn([x, y + h * 0.42]));
      }
    }
    // The tiny point at the base of each scale.
    art.dots(tips, art.u(0.7), '#4E6A32', { opacity: 0.6 });
  });
  depth(art, shape.pts, { core: '#4F6E32', rim: '#E6F1C2', size: rx });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.5, -0.8],
    [0.3, -0.8],
    [0.14, -0.6],
  ], { opacity: 0.75 });
  // A short woody stem sitting in the dip.
  const [tx, ty] = shape.at(0.03, 0);
  const sw = Math.max(art.u(5), rx * 0.1);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    stemCollar(art, tx, ty + art.u(1.5), sw * 0.9, sw * 0.36, 0, '#7D7A42');
    stem(art, tx, ty + art.u(2), ry * 0.14, sw, '#76683C', 0.15);
  });
}

// ---------- Mango (Haden): a plump kidney-oval with a beak, golden with a crimson blush ----------

export function mango(art, { cx, cy, L, W }) {
  const angle = 16;
  const rx = W / 2;
  const ry = L / 2;
  // Clockwise from the stem end; x in half-widths, y in half-lengths. Down the
  // right side, a shallow dip (the sinus), then the beak pokes out beside the bottom.
  const P = [
    [-0.1, -1.0],
    [0.38, -0.96],
    [0.76, -0.81],
    [0.96, -0.51],
    [0.99, -0.15],
    [0.91, 0.18],
    [0.78, 0.42],
    [0.7, 0.56],
    [0.69, 0.66],
    [0.74, 0.76],
    [0.72, 0.86],
    [0.58, 0.94],
    [0.36, 0.99],
    [0.08, 0.99],
    [-0.3, 0.91],
    [-0.64, 0.72],
    [-0.88, 0.42],
    [-1.0, 0.04],
    [-0.96, -0.38],
    [-0.8, -0.72],
    [-0.5, -0.94],
  ];
  const put = ([x, y]) => rotatePoint([cx + x * rx, cy + y * ry], cx, cy, angle);
  const pts = P.map(put);
  const d = smoothClosed(pts);
  shadedBody(art, d, {
    fill: '#F6C148',
    shadow: '#DA8E30',
    lit: '#FFE8A6',
    cx,
    cy,
    rx,
    ry,
    angle,
    softLit: true,
    beneath: () => {
      // Golden yellow, warming to orange and then a crimson blush on the sunny shoulder.
      blush(art, ...put([-0.4, 0.55]), rx * 0.9, ry * 0.6, '#FBD656', { opacity: 0.12, angle });
      blush(art, ...put([0.3, -0.2]), rx * 1.05, ry * 0.75, '#F49A3C', { opacity: 0.11, steps: 5, angle });
      blush(art, ...put([0.52, -0.5]), rx * 1.05, ry * 0.78, '#C92A3C', { opacity: 0.17, angle });
      // Mottling: little uneven patches of color, as on a real mango.
      const rnd = random('mango-mottle');
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * 0.75;
        art.fill(blotch(...put([Math.cos(a) * r, Math.sin(a) * r]), rx * (0.1 + rnd() * 0.08), rnd, 1.3), rnd() < 0.5 ? '#F7D25A' : '#EE9A3C', { opacity: 0.25 });
      }
      // Small pale freckles (lenticels), a few a little bigger.
      const specks = [];
      const big = [];
      for (let i = 0; i < 170; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * 0.92;
        (i % 6 === 0 ? big : specks).push(put([Math.cos(a) * r, Math.sin(a) * r]));
      }
      art.dots(specks, art.u(0.55), '#FFF3C8', { opacity: 0.7 });
      art.dots(big, art.u(0.85), '#FFF0BE', { opacity: 0.6 });
    },
  });
  // A faint ridge runs up the ventral side from the beak.
  art.clipped(d, () => {
    art.ink(smoothOpen([put([0.62, 0.74]), put([0.66, 0.4]), put([0.68, 0.0]), put([0.6, -0.4])]), { width: 1.1, color: '#C47A2A', double: false, opacity: 0.3 });
  });
  depth(art, pts, { core: '#C66A22', rim: '#FFE2A8', size: rx });
  art.ink(d, { width: 2.4 });
  // The dried remnant of the flower's style, at the tip of the beak.
  art.dots([put([0.715, 0.79])], art.u(1.1), '#6B4A2A', { opacity: 0.85 });
  art.highlight(smoothOpen([put([-0.76, 0.12]), put([-0.74, -0.38]), put([-0.42, -0.74])]));
  // A small stem set in a shallow cavity.
  const [tx, ty] = put([-0.1, -0.99]);
  art.ink(smoothOpen([put([-0.32, -0.9]), put([-0.1, -0.86]), put([0.14, -0.92])]), { width: 1.1, color: '#B97A2A', double: false, opacity: 0.45 });
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    stemCollar(art, tx, ty + art.u(1.5), Math.max(art.u(4.5), rx * 0.1) * 0.9, Math.max(art.u(4.5), rx * 0.1) * 0.36, 0, '#7E8240');
    stem(art, tx, ty + art.u(2), ry * 0.12, Math.max(art.u(4.5), rx * 0.1), '#6E6436', 0.18);
  });
}

// ---------- Cacao pod: ribbed, warty, yellow-orange to red ----------

export function cacaoPod(art, { cx, cy, L, W }) {
  const angle = 30;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.55) * Math.pow(1 - t, 0.85), {
    n: 30,
    angle,
    seed: 'cacao',
    wobble: 0.01,
    bend: (t) => 0.3 * t * t * t - 0.08,
  });
  // Ten ridges around the pod; the furrows between them face us at these angles.
  const furrows = [-80, -44, -8, 28, 64];
  shadedBody(art, shape.d, {
    fill: '#EE9A3C',
    shadow: '#B8552B',
    lit: '#FBCB68',
    cx,
    cy,
    rx,
    ry,
    angle,
    beneath: () => {
      // Yellower at the stem, redder toward the tip and along the shadowed side.
      blush(art, ...shape.at(0.8, 0.3), rx * 1.0, ry * 0.5, '#D9502C', { opacity: 0.14, angle });
      blush(art, ...shape.at(0.2, -0.3), rx * 0.75, ry * 0.32, '#F8C650', { opacity: 0.14, angle });
      // Each ridge's right flank turns away from the light.
      for (const f of furrows) {
        const band = smoothClosed([...shape.meridian(f - 15), ...shape.meridian(f).reverse()].map(shape.turn));
        art.fill(band, '#B04A2A', { opacity: 0.38 });
      }
      // A fine, leathery wrinkling all over.
      speckle(art, shape, 380, 'cacao-grain-dark', { minPx: 0.3, maxPx: 0.55, color: '#9A4422', opacity: 0.35 });
      speckle(art, shape, 300, 'cacao-grain-light', { minPx: 0.3, maxPx: 0.5, color: '#FFDB92', opacity: 0.4 });
      // A few small brown blemishes.
      const rnd = random('cacao-blemish');
      for (const [x, y] of scatter(shape, 5, 'cacao-blemish-spots', { t0: 0.25, t1: 0.9, theta: 60 })) {
        art.fill(blotch(x, y, art.u(1.4 + rnd() * 1.4), rnd), '#8A4A22', { opacity: 0.5 });
      }
    },
  });
  art.clipped(shape.d, () => {
    for (const f of furrows) {
      art.ink(smoothOpen(shape.meridian(f).map(shape.turn)), { width: 1.5, color: '#7E3418', double: false, opacity: 0.85 });
      art.ink(smoothOpen(shape.meridian(f + 7, 0.06, 0.94).map(shape.turn)), { width: 2.4, color: '#FFE3A0', double: false, opacity: f < 30 ? 0.7 : 0.35 });
    }
    // Warty bumps, crowded along the ridges and scattered between them, big and small.
    const rnd = random('cacao-warts');
    const list = [];
    for (const f of furrows) {
      const ridge = f + 18;
      if (ridge > 86) continue;
      for (let t = 0.05 + rnd() * 0.04; t < 0.94; t += 0.024 + rnd() * 0.045) {
        const s = Math.sin(rad(ridge + (rnd() - 0.5) * 14));
        list.push({ p: shape.at(t, s), r: art.u(0.9 + rnd() * 1.3) * Math.sqrt(1 - s * s * 0.5) });
      }
    }
    for (let i = 0; i < 80; i++) {
      const t = 0.08 + rnd() * 0.84;
      const s = Math.sin(rad(-80 + rnd() * 160));
      list.push({ p: shape.at(t, s), r: art.u(0.55 + rnd() * 0.6) });
    }
    bumps(art, list, { dark: '#7E3418', light: '#FAD27E', darkOpacity: 0.45, lightOpacity: 0.85 });
  });
  depth(art, shape.pts, { core: '#8E3A1A', rim: '#FFD08E', size: rx });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.55, -0.72],
    [0.38, -0.74],
    [0.22, -0.6],
  ], { opacity: 0.75 });
  // A thick woody stalk on a swollen cushion, with a cut end.
  art.transformed(`rotate(${angle} ${cx} ${cy})`, () => {
    const [ax, ay] = shape.axis(0);
    const sw = W * 0.13;
    const sl = L * 0.09;
    stemCollar(art, ax, ay + sw * 0.25, sw * 0.82, sw * 0.34, 0, '#8A6A3C');
    const stalk = `M ${ax - sw * 0.6} ${ay + sw * 0.25} C ${ax - sw * 0.52} ${ay - sl * 0.3}, ${ax - sw * 0.45} ${ay - sl * 0.75}, ${ax - sw * 0.42} ${ay - sl} L ${ax + sw * 0.42} ${ay - sl} C ${ax + sw * 0.45} ${ay - sl * 0.75}, ${ax + sw * 0.52} ${ay - sl * 0.3}, ${ax + sw * 0.6} ${ay + sw * 0.25} Z`;
    art.fill(stalk, '#735634');
    art.hatch(stalk, '#3F2C18', { angle: -50 - angle, gapPx: 3, opacity: 0.35, except: `M ${ax - sw} ${ay + sw} L ${ax - sw} ${ay - sl * 1.2} L ${ax - sw * 0.05} ${ay - sl * 1.2} L ${ax - sw * 0.05} ${ay + sw} Z` });
    for (const k of [-0.2, 0.15]) art.ink(`M ${ax + sw * k} ${ay - sl * 0.1} L ${ax + sw * k * 0.9} ${ay - sl * 0.85}`, { width: 0.9, color: '#4A3420', double: false, opacity: 0.5 });
    art.ink(stalk, { width: 1.8 });
    const cut = ellipse(ax, ay - sl, sw * 0.42, sw * 0.2);
    art.fill(cut, '#CBA878');
    art.fill(ellipse(ax, ay - sl, sw * 0.18, sw * 0.08), '#9C7A4C', { opacity: 0.8 });
    art.ink(cut, { width: 1.4 });
  });
}

// ---------- Papaya (Solo): pear-shaped, green ripening to yellow-orange ----------

export function papaya(art, { cx, cy, L, W }) {
  const angle = -9;
  const rx = W / 2;
  const ry = L / 2;
  const shape = profileShape(cx, cy, L, W, (t) => Math.pow(t, 0.4) * Math.pow(1 - t, 0.42) * (0.7 + 0.3 * smoothstep(0.1, 0.75, t)), {
    n: 24,
    angle,
    seed: 'papaya',
    wobble: 0.012,
  });
  // Five shallow grooves run the length of the fruit; three face us.
  const grooves = [-58, -6, 46];
  shadedBody(art, shape.d, {
    fill: '#F7B048',
    shadow: '#CD7C2C',
    lit: '#FDD98A',
    cx,
    cy: cy + ry * 0.05,
    rx,
    ry,
    angle,
    beneath: () => {
      // Green lingers at the stem end and in tapering streaks running down the fruit.
      blush(art, ...shape.at(0.0, 0), rx * 1.05, ry * 0.66, '#86B048', { opacity: 0.19, angle, inner: 0.35 });
      const streak = (theta, len, width, opacity) => {
        const edge = (side) => {
          const out = [];
          for (let i = 0; i <= 14; i++) {
            const f = i / 14;
            const wave = Math.sin(f * Math.PI * 2.2 + theta) * 2.5;
            out.push(shape.local(0.03 + len * f, Math.sin(rad(Math.max(-88, Math.min(88, theta + wave + side * width * (1 - f ** 1.4)))))));
          }
          return out;
        };
        art.fill(smoothClosed([...edge(-1), ...edge(1).reverse()].map(shape.turn)), '#8CB84C', { opacity });
      };
      for (const [theta, len] of [
        [-58, 0.6],
        [-30, 0.42],
        [-6, 0.74],
        [20, 0.48],
        [46, 0.66],
        [74, 0.5],
      ]) {
        streak(theta, len, 13, 0.24);
        streak(theta, len * 0.85, 6.5, 0.5);
      }
      // Faint ridges: each lobe's right flank a shade darker, its left flank catching light.
      for (const g of grooves) {
        art.fill(smoothClosed([...shape.meridian(g - 12, 0.03, 0.97, 14), ...shape.meridian(g, 0.03, 0.97, 14).reverse()].map(shape.turn)), '#D07C2E', { opacity: 0.2 });
        art.fill(smoothClosed([...shape.meridian(g, 0.06, 0.94, 14), ...shape.meridian(g + 8, 0.06, 0.94, 14).reverse()].map(shape.turn)), '#FFE6A6', { opacity: 0.3 });
      }
      // Tiny pale lenticels, and a few freckled sugar spots of a ripe fruit.
      speckle(art, shape, 260, 'papaya-lenticels', { minPx: 0.3, maxPx: 0.6, color: '#FFF4CE', opacity: 0.55 });
      const rnd = random('papaya-sugar');
      for (const [x, y] of scatter(shape, 9, 'papaya-sugar-spots', { t0: 0.35, t1: 0.92, theta: 70 })) {
        art.fill(blotch(x, y, art.u(0.9 + rnd() * 1.1), rnd), '#B8742E', { opacity: 0.4 });
      }
    },
  });
  art.clipped(shape.d, () => {
    for (const g of grooves) art.ink(smoothOpen(shape.meridian(g, 0.08, 0.9, 14).map(shape.turn)), { width: 1.1, color: '#B06A22', double: false, opacity: 0.22 });
  });
  depth(art, shape.pts, { core: '#B4601C', rim: '#FFE2A4', size: rx });
  art.ink(shape.d, { width: 2.4 });
  gleam(art, shape, [
    [0.62, -0.78],
    [0.45, -0.76],
    [0.3, -0.62],
  ]);
  // The dried flower at the blossom end.
  const [bx, by] = shape.at(0.975, 0);
  art.fill(ellipse(bx, by, art.u(3.2), art.u(2.5)), '#7A6640');
  art.fill(ellipse(bx - art.u(0.6), by - art.u(0.5), art.u(1.3), art.u(1)), '#B39A66', { opacity: 0.8 });
  art.ink(ellipse(bx, by, art.u(3.2), art.u(2.5)), { width: 1.2, double: false });
  // A short, thick stem in a ring-shaped scar.
  const [tx, ty] = shape.at(0.0, 0);
  const sw = Math.max(art.u(6), rx * 0.14);
  art.transformed(`rotate(${angle} ${tx} ${ty})`, () => {
    stemCollar(art, tx, ty + art.u(1.5), sw * 0.95, sw * 0.4, 0, '#9CA04E');
    stem(art, tx, ty + art.u(2), ry * 0.1, sw, '#7E8846', 0.06);
  });
}

export const DRAWINGS = {
  mangosteen,
  guava,
  avocado,
  cherimoya,
  mango,
  'cacao pod': cacaoPod,
  papaya,
};

/** Preview sizes (cm), the same as the weekly table in content/sizes/weeks.json. */
export const SIZES = {
  mangosteen: { lengthCm: 6.5, widthCm: 6.5 },
  guava: { lengthCm: 7.5, widthCm: 6.5 },
  avocado: { lengthCm: 12, widthCm: 8.3 },
  cherimoya: { lengthCm: 13, widthCm: 10 },
  mango: { lengthCm: 13.5, widthCm: 10 },
  'cacao pod': { lengthCm: 17, widthCm: 8.5 },
  papaya: { lengthCm: 14, widthCm: 8.6 },
};
