// The adult hands that hold each week's fruit, drawn at true size in millimetres.
//
// An average adult woman's right hand (US Army ANSUR II, 2012: hand length
// 181 mm from wrist crease to middle fingertip, palm breadth 78 mm), palm up,
// seen from above: fingers point up the page and the thumb is on the right.
// Built from a simple skeleton so the anatomy holds: finger bases on an arc
// (middle highest, little finger lowest), index about as long as the ring
// finger, the little finger ending near the ring finger's top joint, fingers
// tapering to padded tips, a thumb that opens at about 40°, the thenar and
// hypothenar pads, the three main palm creases, joint creases on every finger
// and a slightly cupped palm. Big fruits rest in two cupped hands: the same
// hand and its mirror image, little fingers together.

import { ellipse, mix, smoothClosed, smoothOpen } from './kit.mjs';

export const SKIN_TONES = {
  light: { fill: '#FADCC8', shadow: '#EDBDA3', crease: '#D49A82', glow: '#FFEFE4' },
  medium: { fill: '#F0BE9A', shadow: '#DFA07D', crease: '#C07E5E', glow: '#FAD8BF' },
  tan: { fill: '#D79E73', shadow: '#BF8258', crease: '#9E6340', glow: '#E8BB94' },
  deep: { fill: '#A16B4B', shadow: '#87553A', crease: '#6B3D27', glow: '#B98361' },
};

const deg = (d) => (d * Math.PI) / 180;

// Fingers: base centre (at the proximal crease), width there, visible length, tilt (deg, + toward the thumb).
const FINGERS = [
  { name: 'little', base: [-30.5, -87], width: 15, length: 57, tilt: -7 },
  { name: 'ring', base: [-13.5, -96], width: 17, length: 72, tilt: -2.5 },
  { name: 'middle', base: [3.5, -101], width: 17.8, length: 80, tilt: 0.5 },
  { name: 'index', base: [21.5, -97], width: 17.8, length: 70, tilt: 4.5 },
];

// Width along a finger (fraction of base width) at fraction t of its length:
// slight knuckle swellings at the joints, tapering to a padded tip.
const PROFILE = [
  [0, 1],
  [0.18, 0.95],
  [0.34, 0.92],
  [0.47, 0.93],
  [0.6, 0.88],
  [0.74, 0.87],
];

function fingerFrame(f) {
  const a = deg(f.tilt);
  const dir = [Math.sin(a), -Math.cos(a)]; // up the finger
  const side = [Math.cos(a), Math.sin(a)]; // toward the thumb side
  const at = (t, s) => [f.base[0] + dir[0] * f.length * t + side[0] * s, f.base[1] + dir[1] * f.length * t + side[1] * s];
  return { dir, side, at };
}

/** One finger's outline: left edge up, around the rounded tip, right edge down. */
function fingerEdges(f) {
  const { at } = fingerFrame(f);
  const r = (f.width / 2) * 0.8;
  // The tip's round sits so the finger reaches exactly its full length.
  const tc = 1 - r / f.length;
  const profile = [...PROFILE, [tc, 0.8]];
  const left = profile.map(([t, k]) => at(t, (-f.width / 2) * k));
  const right = profile.map(([t, k]) => at(t, (f.width / 2) * k)).reverse();
  const tip = [];
  for (let i = 1; i < 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI; // left (π) → over the top → right (0)
    tip.push(at(tc + (Math.sin(a) * r) / f.length, Math.cos(a) * r));
  }
  return { left, tip, right };
}

// Thumb skeleton: metacarpophalangeal joint, interphalangeal joint and tip.
const THUMB = { mcp: [41, -54], ip: [56.5, -75.5], tip: [69.5, -96], widths: [22.5, 20, 18.5] };

function thumbFrame() {
  const u = [THUMB.tip[0] - THUMB.mcp[0], THUMB.tip[1] - THUMB.mcp[1]];
  const len = Math.hypot(u[0], u[1]);
  const dir = [u[0] / len, u[1] / len];
  const inner = [dir[1], -dir[0]]; // toward the index finger (upper left)
  return { dir, inner, outer: [-inner[0], -inner[1]] };
}

const add = (p, v, s) => [p[0] + v[0] * s, p[1] + v[1] * s];

function buildOutline() {
  const pts = [];
  // Forearm and the little-finger side of the palm, with the hypothenar pad.
  const ulnar = [
    [-30, 60],
    [-28.5, 20],
    [-27.5, 0],
    [-31.5, -9],
    [-37, -26],
    [-40.3, -48],
    [-40.6, -68],
    [-39, -82],
  ];
  pts.push(...ulnar);
  const fingers = FINGERS.map(fingerEdges);
  fingers.forEach((edges, i) => {
    pts.push(...edges.left, ...edges.tip, ...edges.right);
    // The web between this finger and the next dips slightly toward the palm.
    if (i < fingers.length - 1) {
      const a = edges.right[edges.right.length - 1];
      const b = fingers[i + 1].left[0];
      pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2.6]);
    }
  });
  // Down the index side to the web of the thumb.
  pts.push([31.5, -91], [34, -83]);
  // Thumb: inner edge up, rounded tip, outer edge down.
  const { dir, inner, outer } = thumbFrame();
  const mid = [(THUMB.mcp[0] + THUMB.ip[0]) / 2, (THUMB.mcp[1] + THUMB.ip[1]) / 2];
  const pad = add(THUMB.tip, dir, -8.8);
  const [wm, wi, wt] = THUMB.widths;
  pts.push(add(mid, inner, wm * 0.47), add(THUMB.ip, inner, wi * 0.48), add(pad, inner, wt * 0.47));
  for (let i = 1; i < 7; i++) {
    const a = (i / 7) * Math.PI;
    const r = wt * 0.46;
    pts.push([pad[0] + inner[0] * Math.cos(a) * r + dir[0] * Math.sin(a) * r, pad[1] + inner[1] * Math.cos(a) * r + dir[1] * Math.sin(a) * r]);
  }
  pts.push(add(pad, outer, wt * 0.48), add(THUMB.ip, outer, wi * 0.5), add(THUMB.mcp, outer, wm * 0.52));
  // Thenar pad bulging down to the wrist, then the forearm.
  pts.push([51, -38], [47.5, -25], [39, -10], [28.5, 0], [29.5, 20], [31, 60]);
  return pts;
}

const OUTLINE_POINTS = buildOutline();
// The hand's silhouette (closed below the picture) and its visible outline (open at the forearm).
const SILHOUETTE = `${smoothClosed(OUTLINE_POINTS, 0.85)}`;
const OUTLINE = smoothOpen(OUTLINE_POINTS, 0.85);

/** Where the middle of the palm is, in the hand's own coordinates. */
export const PALM = { x: -1, y: -55 };

/** Creases: across each finger at its joints, the thumb's joints, the palm and the wrist. */
function creases() {
  const lines = [];
  for (const f of FINGERS) {
    const { at } = fingerFrame(f);
    const across = (t, k, bow) => {
      const w = (f.width / 2) * k;
      const a = at(t, -w);
      const b = at(t, w);
      const c = at(t + bow / f.length, 0);
      return `M ${a[0]} ${a[1]} Q ${c[0]} ${c[1]} ${b[0]} ${b[1]}`;
    };
    lines.push({ d: across(0.035, 0.72, 1.2), w: 1.3 });
    lines.push({ d: across(0.07, 0.6, 1), w: 1 });
    lines.push({ d: across(0.47, 0.78, 1.4), w: 1.25 });
    lines.push({ d: across(0.5, 0.62, 1.2), w: 0.95 });
    lines.push({ d: across(0.745, 0.7, 1.2), w: 1.1 });
  }
  const { inner, outer } = thumbFrame();
  for (const [p, k] of [
    [[47.5, -66], 0.75],
    [THUMB.ip, 0.78],
  ]) {
    const a = add(p, inner, 9 * k);
    const b = add(p, outer, 9 * k);
    lines.push({ d: `M ${a[0]} ${a[1]} Q ${(a[0] + b[0]) / 2 + 1.2} ${(a[1] + b[1]) / 2 - 1.6} ${b[0]} ${b[1]}`, w: 1.2 });
  }
  // Palm: heart line, head line, life line (around the thenar pad).
  lines.push({ d: smoothOpen([[-40, -66], [-28, -70.5], [-14, -76], [0, -82], [9.5, -88], [13, -93]]), w: 1.6 });
  lines.push({ d: smoothOpen([[33, -76], [20, -72.5], [5, -67.5], [-12, -62], [-27, -56.5]]), w: 1.5 });
  lines.push({ d: smoothOpen([[33, -76], [24.5, -63], [19.5, -46], [18, -29], [15.5, -15], [12, -5]]), w: 1.6 });
  // A few fine lines that make a palm look real.
  lines.push({ d: smoothOpen([[-6, -84], [-4, -70], [-3, -52]]), w: 0.8 });
  lines.push({ d: smoothOpen([[-38, -40], [-30, -38], [-22, -37]]), w: 0.8 });
  // Wrist creases.
  lines.push({ d: smoothOpen([[-25, -1.5], [0, 1], [25, -1.5]]), w: 1.2 });
  lines.push({ d: smoothOpen([[-25.5, 5.5], [0, 7.5], [26, 5.5]]), w: 0.9 });
  return lines;
}

const CREASES = creases();

/** Draws one right hand (mirror = left hand) into `art`, positioned by `transform`. */
export function drawHand(art, { tone = 'medium', transform = '', mirror = false } = {}) {
  const skin = SKIN_TONES[tone];
  const t = `${transform}${mirror ? ' scale(-1 1)' : ''}`;
  art.transformed(t, () => {
    // Soft shadow on the paper.
    art.transformed(`translate(${art.u(3)} ${art.u(5)})`, () => art.fill(SILHOUETTE, '#5A3A28', { opacity: 0.1, roughness: 0.3 }));
    art.fill(SILHOUETTE, skin.fill, { roughness: 0.3 });
    art.clipped(SILHOUETTE, () => {
      // The cupped hollow of the palm, a little shaded.
      art.fill(ellipse(-3, -56, 23, 27), skin.shadow, { opacity: 0.32, roughness: 0.2 });
      art.fill(ellipse(-6, -62, 15, 17), skin.shadow, { opacity: 0.22, roughness: 0.2 });
      // Light on the pads: thenar (thumb side), hypothenar (little-finger side) and below the fingers.
      art.fill(ellipse(31, -34, 18, 24), skin.glow, { opacity: 0.45, roughness: 0.2 });
      art.fill(ellipse(31, -36, 11, 15), skin.glow, { opacity: 0.4, roughness: 0.2 });
      art.fill(ellipse(-31, -42, 10, 24), skin.glow, { opacity: 0.4, roughness: 0.2 });
      art.fill(ellipse(-6, -92, 27, 6), skin.glow, { opacity: 0.55, roughness: 0.2 });
      for (const f of FINGERS) {
        const { at } = fingerFrame(f);
        // Each finger rounds away from the light on its thumb side, and gets a lit pad.
        const shadeBand = smoothClosed([at(0.02, f.width * 0.18), at(0.5, f.width * 0.2), at(0.9, f.width * 0.16), at(0.9, f.width * 0.42), at(0.5, f.width * 0.48), at(0.02, f.width * 0.52)]);
        art.fill(shadeBand, skin.shadow, { opacity: 0.7, roughness: 0.2 });
        for (const [t, ry] of [
          [0.25, 0.2],
          [0.6, 0.12],
          [0.88, 0.1],
        ]) {
          const c = at(t, -f.width * 0.08);
          art.fill(ellipse(c[0], c[1], f.width * 0.26, f.length * ry * 0.5), skin.glow, { opacity: 0.6, roughness: 0.2 });
        }
      }
      // The thumb's shadow side and its pad.
      const { outer, dir } = thumbFrame();
      const thumbShade = smoothClosed([add(THUMB.mcp, outer, 4), add(THUMB.ip, outer, 4), add(THUMB.tip, outer, 3), add(THUMB.tip, outer, 9), add(THUMB.ip, outer, 10), add(THUMB.mcp, outer, 11)]);
      art.fill(thumbShade, skin.shadow, { opacity: 0.7, roughness: 0.2 });
      const pad = add(THUMB.tip, dir, -9);
      art.fill(ellipse(pad[0] - 1.5, pad[1], 5.5, 6.5), skin.glow, { opacity: 0.6, roughness: 0.2 });
      // Pencil hatching in the deepest shadows: the palm hollow and the thumb's outer side.
      art.hatch(ellipse(-3, -56, 16, 20), skin.crease, { angle: -50, gapPx: 4.4, widthPx: 0.8, opacity: 0.16 });
      art.hatch(thumbShade, skin.crease, { angle: -10, gapPx: 3.6, widthPx: 0.9, opacity: 0.3 });
      // The forearm's far side.
      art.fill(smoothClosed([[18, 8], [26, 4], [31, 60], [20, 60]]), skin.shadow, { opacity: 0.5, roughness: 0.2 });
    });
    for (const c of CREASES) art.ink(c.d, { width: c.w, color: skin.crease, double: false, roughness: 0.7, opacity: 0.85, wobblePx: 0.8 });
    // A thin lit rim along the upper-left edges, then the ink outline.
    art.ink(OUTLINE, { width: 2.3, color: mix(skin.crease, '#3B2A20', 0.65) });
  });
}

/**
 * The hands for a picture: 'one' is a single open right hand with the palm
 * centred on (0, 0); 'two' is a pair of cupped hands meeting at x = 0.
 * Returns where the fruit rests.
 */
export function drawHands(art, mode, { tone = 'medium' } = {}) {
  if (mode === 'one') {
    drawHand(art, { tone, transform: `translate(${-PALM.x} ${-PALM.y})` });
    return { x: 0, y: 0 };
  }
  // Two hands, little-finger edges together, tilted slightly apart like a bowl.
  drawHand(art, { tone, transform: `rotate(-5 0 ${-PALM.y}) translate(-38 ${-PALM.y})`, mirror: true });
  drawHand(art, { tone, transform: `rotate(5 0 ${-PALM.y}) translate(38 ${-PALM.y})` });
  return { x: 0, y: 0 };
}

/** The hands' own bounds (mm), relative to where the fruit rests. */
export function handBounds(mode) {
  const top = -182 - PALM.y;
  if (mode === 'one') return { minX: -42 - PALM.x, maxX: 81 - PALM.x, minY: top - 2, maxY: 60 - PALM.y };
  return { minX: -124, maxX: 124, minY: top - 10, maxY: 60 - PALM.y };
}

