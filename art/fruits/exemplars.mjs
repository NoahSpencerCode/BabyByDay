// Exemplar fruit drawings: they set the style for every other fruit.
//
// Each drawing is a function (art, { cx, cy, L, W, fruit }) that draws the
// fruit at its real size (L = length, W = width, in mm) centred on (cx, cy),
// long side vertical, in this order:
//   1. art.body(...)  base color, lit area, hatched shadow and ink outline
//   2. surface detail (speckles, ribs, scales, spikes), sized in display
//      pixels with art.u(px) or as a fraction of the fruit's size
//   3. a highlight on the upper left (light comes from the upper left)
//   4. stems, leaves and crowns, each with its own fill and ink outline
// Keep detail readable at the size the fruit appears on screen, and keep
// every random choice seeded so the drawing never changes between builds.

import { ellipse, oval, ovalPoints, random, rotatePoint, shade, smoothClosed, smoothOpen } from '../kit.mjs';

const LEAF = '#5FAE4F';
const STEM = '#7A5A3A';

/** A small leaf: base at (x, y), pointing at angle (deg, 0 = up), length len (mm). */
export function leaf(art, x, y, angle, len, color = LEAF) {
  const w = len * 0.36;
  const pts = [
    [0, 0],
    [w * 0.55, -len * 0.35],
    [w * 0.35, -len * 0.78],
    [0, -len],
    [-w * 0.4, -len * 0.7],
    [-w * 0.5, -len * 0.3],
  ].map((p) => rotatePoint([x + p[0], y + p[1]], x, y, angle));
  const d = smoothClosed(pts);
  art.fill(d, color);
  art.hatch(d, shade(color, -0.35), { opacity: 0.35, gapPx: 3.2, angle: angle + 60 });
  const tip = rotatePoint([x, y - len * 0.92], x, y, angle);
  art.ink(`M ${x} ${y} Q ${(x + tip[0]) / 2 + 0.3} ${(y + tip[1]) / 2} ${tip[0]} ${tip[1]}`, { width: 1.1, double: false, opacity: 0.7 });
  art.ink(d, { width: 1.8 });
}

/** A short stem rising from (x, y). */
export function stem(art, x, y, len, width, color = STEM, bend = 0.2) {
  const d = `M ${x - width / 2} ${y} C ${x - width / 2} ${y - len * 0.5}, ${x - width / 2 + len * bend} ${y - len * 0.8}, ${x + len * bend} ${y - len} L ${x + len * bend + width} ${y - len + width * 0.2} C ${x + width / 2 + len * bend * 0.6} ${y - len * 0.7}, ${x + width / 2} ${y - len * 0.4}, ${x + width / 2} ${y} Z`;
  art.fill(d, color);
  art.ink(d, { width: 1.8 });
}

// ---------- Passion fruit: purple, round, finely speckled ----------
export function passionFruit(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const d = oval(cx, cy, rx, ry, { points: 18, wobble: 0.02, seed: 12 });
  art.body(d, { fill: '#6B2D5C', shadow: '#43173A', lit: '#91508A', cx, cy, rx, ry });
  // Pale speckles all over.
  const rnd = random('passion-specks');
  const specks = [];
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.92;
    specks.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  art.dots(specks, art.u(0.9), '#D9B8D2', { opacity: 0.8 });
  // The soft wrinkles of a ripe fruit.
  for (const [a, b] of [
    [0.6, 0.15],
    [-0.4, 0.45],
    [0.2, 0.55],
  ]) {
    art.ink(`M ${cx + rx * a} ${cy + ry * b} q ${rx * 0.12} ${-ry * 0.08} ${rx * 0.22} ${ry * 0.02}`, { width: 1.2, color: '#3A1230', double: false, opacity: 0.6 });
  }
  art.highlight(`M ${cx - rx * 0.62} ${cy - ry * 0.15} Q ${cx - rx * 0.58} ${cy - ry * 0.58} ${cx - rx * 0.18} ${cy - ry * 0.72}`);
  stem(art, cx + rx * 0.04, cy - ry * 0.96, ry * 0.22, Math.max(art.u(3), rx * 0.08), '#6E7A3A', 0.25);
  leaf(art, cx + rx * 0.08, cy - ry * 0.95, 55, ry * 0.32, '#7BAF4F');
}

// ---------- Starfruit: golden, five-winged, seen from the side ----------
export function starfruit(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  // Silhouette: pointed ends, with the wing edges rippling along each side.
  const pts = [];
  const n = 30;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2;
    const s = Math.sin(t);
    const c = Math.cos(t);
    const ripple = 1 + 0.045 * Math.sin(s * Math.PI * 2.2);
    const pointy = 1 - 0.22 * Math.abs(s) ** 2.5;
    pts.push([cx + c * rx * ripple * pointy, cy + s * ry]);
  }
  const d = smoothClosed(pts);
  art.body(d, { fill: '#F2C83A', shadow: '#C9942A', lit: '#FBE27A', cx, cy, rx, ry, hatchShadow: false });
  // Two wings face us: the valley between them in shadow, the edges catching light.
  const wing = (k) =>
    [
      [cx + k * rx * 0.1, cy - ry * 0.98],
      [cx + k * rx * 0.7, cy - ry * 0.52],
      [cx + k * rx * 0.86, cy],
      [cx + k * rx * 0.7, cy + ry * 0.52],
      [cx + k * rx * 0.1, cy + ry * 0.98],
    ];
  const valley = smoothClosed([...wing(-0.05), ...wing(0.55).reverse()]);
  art.fill(valley, '#D9A52E', { opacity: 0.55 });
  art.hatch(valley, '#A9741C', { angle: -60, gapPx: 3.6, opacity: 0.45 });
  for (const k of [-0.62, 0.55]) {
    art.ink(smoothOpen(wing(k)), { width: 3.4, color: '#FFF3B0', double: false, opacity: 0.75 });
    art.ink(smoothOpen(wing(k).map(([x, y]) => [x + art.u(1.6), y])), { width: 1.5, color: '#94691A', double: false, opacity: 0.85 });
  }
  art.ink(smoothOpen(wing(-0.05)), { width: 1.5, color: '#94691A', double: false, opacity: 0.85 });
  art.ink(d, { width: 2.4 });
  art.highlight(`M ${cx - rx * 0.36} ${cy - ry * 0.55} Q ${cx - rx * 0.48} ${cy - ry * 0.15} ${cx - rx * 0.42} ${cy + ry * 0.25}`);
  stem(art, cx, cy - ry * 0.98, ry * 0.1, Math.max(art.u(3), rx * 0.07), '#8A6A3A', 0.1);
}

// ---------- Dragon fruit: magenta, with big green-tipped scales ----------
/**
 * One fleshy bract lying on the skin: a curved leaf, pink at the base and
 * lime green over its outer half, with a lit left edge and a shadow tucked
 * under it on the skin.
 */
function bract(art, bx, by, len, width, lean, curl = 1) {
  const R = (p) => rotatePoint(p, bx, by, lean);
  const c = width * 0.14 * curl; // the bract bends a little sideways toward its tip
  const pts = [
    [bx - width / 2, by + len * 0.18],
    [bx - width * 0.44, by - len * 0.22],
    [bx - width * 0.16 + c * 0.4, by - len * 0.66],
    [bx + width * 0.06 + c, by - len],
    [bx + width * 0.3 + c * 0.6, by - len * 0.6],
    [bx + width * 0.48, by - len * 0.18],
    [bx + width / 2, by + len * 0.18],
  ].map(R);
  const flap = smoothClosed(pts);
  // Shadow cast on the skin below the bract.
  art.fill(smoothClosed(pts.map(([x, y]) => [x + art.u(2.5), y + art.u(3)])), '#9E2457', { opacity: 0.35 });
  art.fill(flap, '#F46FA6');
  // Green outer half, blending in through a paler band.
  const band = (t0, t1) =>
    smoothClosed(
      [
        [bx - width * (0.44 - t0 * 0.3) + c * t0, by - len * t0],
        [bx - width * 0.16 + c * 0.4, by - len * Math.min(0.66, (t0 + t1) / 2)],
        [bx + width * 0.06 + c, by - len * t1],
        [bx + width * 0.3 + c * 0.6, by - len * Math.max(t0, 0.6)],
        [bx + width * (0.46 - t0 * 0.3) + c * t0 * 0.6, by - len * t0],
      ].map(R),
    );
  art.fill(band(0.42, 1), '#C9E07A', { opacity: 0.9 });
  art.fill(band(0.55, 1), '#9CCB45');
  art.hatch(flap, '#B02E66', { angle: lean - 30, gapPx: 3.4, opacity: 0.3, except: smoothClosed(pts.map(([x, y]) => [x - width * 0.14, y])) });
  // Midrib and a lit left edge.
  const rib = [R([bx, by + len * 0.1]), R([bx + c * 0.5, by - len * 0.5]), R([bx + width * 0.04 + c, by - len * 0.88])];
  art.ink(smoothOpen(rib), { width: 1.1, color: '#A8326A', double: false, opacity: 0.55 });
  art.ink(smoothOpen([pts[1], pts[2], pts[3]].map(([x, y]) => [x + art.u(1.6), y])), { width: 1.6, color: '#FFFFFF', double: false, opacity: 0.55 });
  art.ink(flap, { width: 1.7 });
}

export function dragonFruit(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const d = oval(cx, cy, rx, ry, { points: 16, wobble: 0.03, taper: 0.12, seed: 21 });
  // Bracts poking out from the sides, drawn first so the body overlaps their bases.
  for (const [ux, uy, lean] of [
    [-0.96, 0.25, -70],
    [0.98, 0.1, 72],
    [-0.9, -0.42, -55],
    [0.92, -0.38, 58],
    [-0.7, 0.72, -120],
    [0.68, 0.74, 120],
  ]) {
    bract(art, cx + ux * rx, cy + uy * ry, ry * 0.34, rx * 0.36, lean, ux < 0 ? -1 : 1);
  }
  art.body(d, { fill: '#E9508C', shadow: '#A8285E', lit: '#F892BD', cx, cy, rx, ry });
  // Subtle mottling and fine streaks in the skin.
  art.clipped(d, () => {
    const rnd = random('dragon-mottle');
    for (let i = 0; i < 14; i++) {
      const x = cx + (rnd() * 2 - 1) * rx * 0.85;
      const y = cy + (rnd() * 2 - 1) * ry * 0.85;
      art.fill(ellipse(x, y, rx * (0.06 + rnd() * 0.08), ry * (0.03 + rnd() * 0.05)), rnd() < 0.5 ? '#D63F7B' : '#F27BAA', { opacity: 0.45 });
    }
  });
  // Bracts lying on the face, in staggered rows.
  for (const [ux, uy, lean, s] of [
    [-0.42, 0.62, -12, 0.85],
    [0.3, 0.68, 14, 0.8],
    [-0.62, 0.12, -18, 1],
    [0.05, 0.2, 2, 1.05],
    [0.62, 0.15, 20, 0.95],
    [-0.3, -0.32, -10, 1],
    [0.38, -0.3, 12, 1],
  ]) {
    bract(art, cx + ux * rx, cy + uy * ry, ry * 0.4 * s, rx * 0.42 * s, lean, lean < 0 ? -1 : 1);
  }
  art.highlight(`M ${cx - rx * 0.78} ${cy + ry * 0.0} Q ${cx - rx * 0.8} ${cy - ry * 0.36} ${cx - rx * 0.55} ${cy - ry * 0.62}`, { opacity: 0.7 });
  // A crown of closing bracts on top.
  for (const lean of [-28, 0, 28]) {
    bract(art, cx + lean * rx * 0.006, cy - ry * 0.86, ry * 0.3, rx * 0.26, lean, lean < 0 ? -1 : 1);
  }
}

// ---------- Banana: curved, golden, with brown tips ----------
export function banana(art, { cx, cy, L, W }) {
  // Drawn lying diagonally across the palm.
  const angle = -38;
  const half = L / 2;
  const thick = W / 2;
  const top = (t) => {
    const x = cx + (t - 0.5) * L * 0.95;
    const sag = Math.sin(t * Math.PI) * L * 0.16;
    return [x, cy - sag - thick * (0.55 + 0.45 * Math.sin(t * Math.PI))];
  };
  const bottom = (t) => {
    const x = cx + (t - 0.5) * L * 0.95;
    const sag = Math.sin(t * Math.PI) * L * 0.16;
    return [x, cy - sag + thick * (0.35 + 0.65 * Math.sin(t * Math.PI))];
  };
  const upper = [];
  const lower = [];
  for (let i = 0; i <= 10; i++) {
    upper.push(top(0.05 + i * 0.09));
    lower.push(bottom(0.95 - i * 0.09));
  }
  const rot = (pts) => pts.map((p) => rotatePoint(p, cx, cy, angle));
  const d = smoothClosed(rot([...upper, ...lower]));
  art.body(d, { fill: '#F6D24A', shadow: '#D9A82C', lit: '#FCE88A', cx, cy, rx: half * 0.6, ry: thick * 1.4, hatchShadow: false });
  art.hatch(d, '#B8862A', { except: smoothClosed(rot([...upper.map(([x, y]) => [x, y + thick * 0.25]), ...lower.map(([x, y]) => [x, y - thick * 0.7])])), opacity: 0.4, angle: 30 });
  // A ridge running along the fruit.
  const ridge = [];
  for (let i = 0; i <= 8; i++) {
    const t = 0.1 + i * 0.1;
    const [x1, y1] = top(t);
    const [x2, y2] = bottom(t);
    ridge.push([x1 + (x2 - x1) * 0.42, y1 + (y2 - y1) * 0.42]);
  }
  art.ink(smoothOpen(rot(ridge)), { width: 1.4, color: '#B8862A', double: false, opacity: 0.8 });
  // Green-brown stem end and dark blossom tip.
  const stemEnd = rot([top(0.0), top(0.06), bottom(0.06), bottom(0.0)]);
  const [sx, sy] = rotatePoint([cx - L * 0.5, cy - thick * 0.1], cx, cy, angle);
  const neck = smoothClosed([
    stemEnd[1],
    [sx - L * 0.02, sy - thick * 0.25],
    [sx - L * 0.06, sy - thick * 0.15],
    [sx - L * 0.055, sy + thick * 0.35],
    stemEnd[2],
  ]);
  art.fill(neck, '#9C8A3A');
  art.ink(neck, { width: 1.8 });
  const [tx, ty] = rotatePoint(bottom(0.985), cx, cy, angle);
  art.fill(ellipse(tx, ty, thick * 0.22, thick * 0.18), '#4A3A28');
  art.highlight(smoothOpen(rot([top(0.25), top(0.45), top(0.65)]).map(([x, y]) => [x + thick * 0.15, y + thick * 0.35])));
}

// ---------- Pineapple: a lattice of eyes under a spiky crown ----------
export function pineapple(art, { cx, cy, L, W }) {
  // L is the body (as measured); the crown rises about 0.55 L above it, and the
  // whole thing is centred on (cx, cy).
  const bodyL = L;
  const bodyCy = cy + L * 0.27;
  const rx = W / 2;
  const ry = bodyL / 2;
  // Crown first, so the body overlaps its base.
  // Crown: long, broad, slightly curved leaves in two greens, outer ones drooping.
  const crownBase = [cx, bodyCy - ry * 0.88];
  const leaves = [
    [-62, 0.62],
    [62, 0.6],
    [-46, 0.82],
    [46, 0.8],
    [-30, 0.95],
    [30, 0.92],
    [-15, 1.05],
    [15, 1.02],
    [0, 1.1],
    [-7, 0.85],
    [8, 0.88],
  ];
  leaves.forEach(([a, s], i) => {
    const len = L * 0.58 * s;
    const w = Math.max(rx * 0.24, art.u(7));
    const bend = a * 0.12;
    const pts = [
      [crownBase[0] - w / 2, crownBase[1] + w * 0.3],
      [crownBase[0] - w * 0.3 + bend * 0.2, crownBase[1] - len * 0.45],
      [crownBase[0] + bend * 0.6, crownBase[1] - len * 0.85],
      [crownBase[0] + bend, crownBase[1] - len],
      [crownBase[0] + w * 0.2 + bend * 0.5, crownBase[1] - len * 0.6],
      [crownBase[0] + w / 2, crownBase[1] + w * 0.3],
    ].map((p) => rotatePoint(p, crownBase[0], crownBase[1], a));
    const d = smoothClosed(pts, 0.8);
    const color = i % 3 === 0 ? '#5E9E66' : i % 3 === 1 ? '#4A8857' : '#3B7449';
    art.fill(d, color);
    art.hatch(d, '#2A5636', { angle: a + 70, gapPx: 3.4, opacity: 0.3 });
    art.ink(d, { width: 1.6 });
  });
  const body = oval(cx, bodyCy, rx, ry, { points: 18, wobble: 0.02, taper: -0.08, seed: 33 });
  art.body(body, { fill: '#E8B53A', shadow: '#B9832A', lit: '#F6D877', cx, cy: bodyCy, rx, ry });
  // Diamond lattice of eyes.
  art.clipped(body, () => {
    const step = Math.max(rx * 0.36, art.u(16));
    for (let i = -6; i <= 6; i++) {
      art.ink(`M ${cx + i * step - rx * 1.2} ${bodyCy - ry * 1.1} L ${cx + i * step + rx * 1.2} ${bodyCy + ry * 1.1}`, {
        width: 1.3,
        color: '#8C5E1C',
        double: false,
        opacity: 0.8,
      });
      art.ink(`M ${cx + i * step + rx * 1.2} ${bodyCy - ry * 1.1} L ${cx + i * step - rx * 1.2} ${bodyCy + ry * 1.1}`, {
        width: 1.3,
        color: '#8C5E1C',
        double: false,
        opacity: 0.8,
      });
    }
    // A little spike mark in each eye.
    const marks = [];
    const dy = step * (ry / rx) * 0.5;
    for (let r = -8; r <= 8; r++) {
      for (let c = -6; c <= 6; c++) {
        const x = cx + c * step * 0.5 + (r % 2 ? step * 0.25 : 0);
        const y = bodyCy + r * dy;
        if (((x - cx) / rx) ** 2 + ((y - bodyCy) / ry) ** 2 < 0.85) marks.push([x, y]);
      }
    }
    art.dots(marks, art.u(1.3), '#6E4A16', { opacity: 0.75 });
  });
  art.ink(body, { width: 2.4 });
  art.highlight(`M ${cx - rx * 0.6} ${bodyCy - ry * 0.05} Q ${cx - rx * 0.58} ${bodyCy - ry * 0.5} ${cx - rx * 0.25} ${bodyCy - ry * 0.68}`);
}

// ---------- Durian: olive-green and covered in sturdy spikes ----------
export function durian(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const pts = ovalPoints(cx, cy, rx, ry, { points: 20, wobble: 0.03, taper: 0.06, seed: 44 });
  const body = smoothClosed(pts);
  const spike = Math.max(Math.min(rx, ry) * 0.12, art.u(6));
  // Spikes poking out of the silhouette.
  const rnd = random('durian-rim');
  const rim = [];
  const n = Math.round((Math.PI * (rx + ry)) / (spike * 1.25));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.05;
    const x = cx + Math.cos(a) * rx * 0.97;
    const y = cy + Math.sin(a) * ry * 0.97;
    const nx = Math.cos(a);
    const ny = Math.sin(a) * (rx / ry);
    const len = Math.hypot(nx, ny);
    const ux = nx / len;
    const uy = ny / len;
    rim.push(`M ${x - uy * spike * 0.5} ${y + ux * spike * 0.5} L ${x + ux * spike} ${y + uy * spike} L ${x + uy * spike * 0.5} ${y - ux * spike * 0.5} Z`);
  }
  art.fill(rim.join(' '), '#8E9A3C');
  art.ink(rim.join(' '), { width: 1.4, double: false });
  art.body(body, { fill: '#A7B14A', shadow: '#6F7A2C', lit: '#C9CF72', cx, cy, rx, ry });
  // Rows of little pyramids across the face.
  const face = [];
  const step = spike * 1.25;
  for (let y = cy - ry; y <= cy + ry; y += step * 0.86) {
    const row = Math.round((y - cy) / (step * 0.86));
    for (let x = cx - rx; x <= cx + rx; x += step) {
      const px = x + (row % 2 ? step / 2 : 0);
      if (((px - cx) / (rx * 0.9)) ** 2 + ((y - cy) / (ry * 0.9)) ** 2 < 1) face.push([px, y]);
    }
  }
  for (const [x, y] of face) {
    const s = spike * 0.42;
    const tri = `M ${x - s} ${y + s * 0.7} L ${x} ${y - s} L ${x + s} ${y + s * 0.7} Z`;
    art.fill(tri, '#C3C96A', { opacity: 0.9 });
    art.ink(`M ${x - s} ${y + s * 0.7} L ${x} ${y - s} L ${x + s} ${y + s * 0.7}`, { width: 1.1, color: '#4E5620', double: false, opacity: 0.8 });
  }
  art.highlight(`M ${cx - rx * 0.62} ${cy - ry * 0.05} Q ${cx - rx * 0.6} ${cy - ry * 0.5} ${cx - rx * 0.28} ${cy - ry * 0.68}`, { opacity: 0.55 });
  stem(art, cx + rx * 0.02, cy - ry * 0.98, ry * 0.16, Math.max(rx * 0.1, art.u(5)), '#6E5A32', 0.15);
}
