// Baby drawings (embryo): weeks 3–10, from the hollow ball that implants to the
// last day of the embryonic period. See index.mjs for the contract and
// ../soft.mjs for the drawing tools.
//
// What each week shows, and how big it is, comes from
// content/development/appearance.json (Carnegie stages 5, 6, 9, 13, 15, 17, 20
// and 23). Weeks 6–10 are traced from the Kyoto Collection photographs that
// file was measured on (the UNSW stage pages): each figure below is laid out
// in that photograph's own pixel grid and then scaled so that its greatest
// length is the week's length. They lie as the brief asks: on the back, in
// profile, head toward +x, face and belly up. Weeks 3–5 are not body-shaped
// yet and are drawn the way the reference describes them (a ball, a disc seen
// edge-on between its two sacs, a slipper lying on its yolk sac).
//
// Every figure is drawn twice by compose.mjs: at true size in the palm and
// enlarged in the magnifying glass. The enlarged copy is drawn at its enlarged
// size (see `draw`), so sub-millimetre anatomy keeps its precision and line
// widths stay fine. The inked edge, not the skin inside it, is the true size.

import { readFileSync } from 'node:fs';

import { INK, mix } from '../kit.mjs';
import { Soft, bounds, cap, chain, curve, union } from '../soft.mjs';
import { EMBRYO_SKIN } from './skin.mjs';

export const WEEKS = [3, 4, 5, 6, 7, 8, 9, 10];

// ---------- sizes ----------

function readJSON(path) {
  try {
    return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
  } catch {
    return null;
  }
}

const APPEARANCE = readJSON('../../content/development/appearance.json');
const SIZES = readJSON('../../content/sizes/weeks.json');
/** Only used if neither file can be read. */
const LAST_RESORT_MM = { 3: 0.15, 4: 0.2, 5: 2, 6: 5.1, 7: 9.8, 8: 16, 9: 24, 10: 33 };

/** The week's greatest length (weeks 3–5) or crown–rump length (weeks 6–10), in mm. */
export function lengthMm(week) {
  const row = Array.isArray(APPEARANCE) ? APPEARANCE.find((r) => r.week === week) : null;
  if (row && row.crownRumpMm > 0) return row.crownRumpMm;
  const size = Array.isArray(SIZES) ? SIZES.find((r) => r.week === week) : null;
  if (size?.baby?.lengthCm > 0) return size.baby.lengthCm * 10;
  return LAST_RESORT_MM[week];
}

// ---------- palette ----------

const SKIN = EMBRYO_SKIN;
/** The outline: the hand's ink, eased a little further toward rose so a tiny figure stays delicate. */
const OUTLINE = mix(INK, SKIN.line, 0.42);
/** Where the heart is: a warmer, slightly deeper rose (never a red). */
const HEART = mix(SKIN.blush, '#E9897E', 0.5);
const LIVER = mix(SKIN.shade, '#DD9C90', 0.5);
/** The cord and the sacs are paler and a touch cooler than the body. */
const PALE = { base: mix(SKIN.base, '#FFFFFF', 0.4), light: '#FFFAF7', shade: mix(SKIN.shade, '#F3D3CC', 0.55), line: SKIN.line, blush: SKIN.blush };
const FLUID = { base: '#FFF6F1', light: '#FFFFFF', shade: mix(SKIN.base, '#FFFFFF', 0.35), line: SKIN.line, blush: SKIN.blush };
/** The inner cell mass and the disc: the part that becomes the baby, a little warmer than its shell. */
const WARM = { base: mix(SKIN.base, SKIN.blush, 0.3), light: SKIN.light, shade: mix(SKIN.shade, SKIN.blush, 0.45), line: SKIN.line, blush: SKIN.blush };
const EYE_DARK = mix(INK, SKIN.line, 0.18);
const EYE_PALE = '#B9AFAD';

// ---------- geometry ----------

const rad = (deg) => (deg * Math.PI) / 180;
const n4 = (v) => Number(v.toFixed(4));
const disc = (p, r) => cap(p, r, p, r);
const polar = (p, r, deg) => [p[0] + r * Math.cos(rad(deg)), p[1] + r * Math.sin(rad(deg))];

/** Points [x, y, r] along a smooth curve through knots [x, y, r]. */
function spline(knots, per = 4) {
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const out = [];
  const n = knots.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = knots[Math.max(0, i - 1)];
    const p1 = knots[i];
    const p2 = knots[i + 1];
    const p3 = knots[Math.min(n - 1, i + 2)];
    for (let j = 0; j < per; j++) out.push([0, 1, 2].map((c) => cr(p0[c], p1[c], p2[c], p3[c], j / per)));
  }
  out.push([...knots[n - 1]]);
  for (const p of out) p[2] = Math.max(p[2], 0.02);
  return out;
}

/** A chain of capsules through sampled points [x, y, r]. */
const chainOf = (samples) =>
  chain(
    samples.map(([x, y]) => [x, y]),
    samples.map((p) => p[2]),
  );
/** A smooth tapering tube through knots [x, y, r]. */
const tube = (knots, per = 4) => chainOf(spline(knots, per));

/** The greatest straight-line length of a set of capsules. */
function diameter(parts) {
  const discs = parts.flatMap((p) => [
    [p.a, p.ra],
    [p.b, p.rb],
  ]);
  let best = 0;
  for (let i = 0; i < discs.length; i++) {
    for (let j = i; j < discs.length; j++) {
      const d = Math.hypot(discs[i][0][0] - discs[j][0][0], discs[i][0][1] - discs[j][0][1]) + discs[i][1] + discs[j][1];
      if (d > best) best = d;
    }
  }
  return best;
}

/** An ellipse as path data (page units, with enough digits for small things). */
function ellipseD([x, y], rx, ry, rot = 0) {
  const c = Math.cos(rad(rot));
  const s = Math.sin(rad(rot));
  return `M ${n4(x + rx * c)} ${n4(y + rx * s)} A ${n4(rx)} ${n4(ry)} ${n4(rot)} 1 0 ${n4(x - rx * c)} ${n4(y - rx * s)} A ${n4(rx)} ${n4(ry)} ${n4(rot)} 1 0 ${n4(x + rx * c)} ${n4(y + rx * s)} Z`;
}

/** A smooth closed curve through page points. */
function closedD(points) {
  const n = points.length;
  let d = `M ${n4(points[0][0])} ${n4(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    d += ` C ${n4(p1[0] + (p2[0] - p0[0]) / 6)} ${n4(p1[1] + (p2[1] - p0[1]) / 6)}, ${n4(p2[0] - (p3[0] - p1[0]) / 6)} ${n4(p2[1] - (p3[1] - p1[1]) / 6)}, ${n4(p2[0])} ${n4(p2[1])}`;
  }
  return `${d} Z`;
}

// ---------- the pen: a figure's own units → the page ----------

/**
 * Maps a figure (laid out in its own units) onto the page and draws it with
 * the soft toolkit. Capsules are drawn in by the outline's half-width, so the
 * outer edge of the ink line is the figure's true size.
 */
class Pen {
  constructor(art, fig, cx, cy, zoom, widthPx) {
    this.art = art;
    const soft = new Soft(art, SKIN, { widthPx });
    soft.ink = OUTLINE;
    // Keep the outline's heavier shadow side in proportion to a finer line.
    soft.heavy = soft.heavy.map((v) => (v * widthPx) / 2.1);
    this.soft = soft;
    // The skin is drawn a line's width smaller all round, so the inked edge is the true size.
    const full = fig.length * zoom;
    const fit = Math.max(0.6, 1 - (2 * soft.w) / full);
    /** Page millimetres per figure unit. */
    this.k = fig.k * zoom * fit;
    this.x0 = cx - fig.ox * this.k - soft.heavy[0];
    this.y0 = cy - fig.oy * this.k - soft.heavy[1];
    /** The figure's greatest length in display pixels. */
    this.px = full / art.u(1);
  }

  at(p) {
    return [this.x0 + p[0] * this.k, this.y0 + p[1] * this.k];
  }

  mm(v) {
    return v * this.k;
  }

  /** Figure capsules on the page. */
  caps(parts, grow = 0) {
    return parts.map((p) => cap(this.at(p.a), Math.max((p.ra + grow) * this.k, 1e-4), this.at(p.b), Math.max((p.rb + grow) * this.k, 1e-4)));
  }

  /** Skin for page capsules, shaded as one form about `thick` figure units deep. */
  form(parts, thick, options = {}) {
    const t = thick * this.k;
    this.soft.paint(parts, { dx: -0.06 * t, dy: -0.09 * t, blur: 0.08 * t, shrink: 0.17 * t, glow: 0.5, ...options });
    return this;
  }

  /** An airbrushed patch at a figure point (radii and blur in figure units), kept inside page capsules. */
  glow(p, rx, ry, fill, opacity, blur, within = null) {
    const [x, y] = this.at(p);
    this.soft.blob(x, y, rx * this.k, ry * this.k, fill, opacity, Math.max(blur * this.k, this.art.u(0.3)), within);
    return this;
  }

  /** A fine line through figure points. */
  stroke(points, widthPx = 0.8, opacity = 0.55, color = SKIN.line) {
    this.soft.line(curve(points.map((p) => this.at(p))), widthPx, opacity, color);
    return this;
  }

  /** A flat ellipse at a figure point (radii in figure units). */
  spot(p, rx, ry, fill, { rot = 0, stroke = null, widthPx = 0.7, opacity = 1 } = {}) {
    this.soft.shape(ellipseD(this.at(p), rx * this.k, ry * this.k, rot), fill, { stroke, widthPx, opacity });
    return this;
  }

  /** Everything `draw` adds, wrapped in an SVG mask. */
  masked(maskId, draw) {
    const { soft } = this;
    const kept = soft.out;
    soft.out = [];
    draw();
    const inner = soft.out.join('');
    soft.out = kept;
    soft.raw(`<g mask="url(#${maskId})">${inner}</g>`);
    return this;
  }

  /** A mask that hides things near figure point `p`: nothing within r0, everything beyond r1. */
  rootMask(p, r0, r1) {
    const { art } = this;
    const [x, y] = this.at(p);
    const id = art.id('root');
    const big = r1 * this.k * 40;
    art.defs.push(
      `<radialGradient id="${id}g" gradientUnits="userSpaceOnUse" cx="${n4(x)}" cy="${n4(y)}" r="${n4(r1 * this.k)}"><stop offset="${n4(r0 / r1)}" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>` +
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="${n4(x - big)}" y="${n4(y - big)}" width="${n4(big * 2)}" height="${n4(big * 2)}"><rect x="${n4(x - big)}" y="${n4(y - big)}" width="${n4(big * 2)}" height="${n4(big * 2)}" fill="url(#${id}g)"/></mask>`,
    );
    return id;
  }

  /** A mask that lets things fade out along the line from figure point `from` (fully there) to `to` (gone). */
  fadeMask(from, to) {
    const { art } = this;
    const a = this.at(from);
    const b = this.at(to);
    const id = art.id('fade');
    const big = Math.hypot(b[0] - a[0], b[1] - a[1]) * 60 + 50;
    art.defs.push(
      `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${n4(a[0])}" y1="${n4(a[1])}" x2="${n4(b[0])}" y2="${n4(b[1])}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>` +
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="${n4(a[0] - big)}" y="${n4(a[1] - big)}" width="${n4(big * 2)}" height="${n4(big * 2)}"><rect x="${n4(a[0] - big)}" y="${n4(a[1] - big)}" width="${n4(big * 2)}" height="${n4(big * 2)}" fill="url(#${id}g)"/></mask>`,
    );
    return id;
  }

  /**
   * A nearer part (a limb) over farther ones: its outline only where it passes
   * in front of them, growing out of nothing at its root, then its own skin.
   */
  limb(near, far, thick, { root = null, rootR = [0, 0], line = 0.85, colors = SKIN, glow = 0.5 } = {}) {
    const { soft } = this;
    const draw = () => {
      soft.overlapLine(near, far, line);
      this.form(near, thick, { colors, glow });
    };
    if (root) this.masked(this.rootMask(root, rootR[0], rootR[1]), draw);
    else draw();
    return this;
  }

  /** A filled rim: page capsules grown by a line's width, in a flat color (paint the inside over it). */
  rim(parts, widthPx = 0.7, color = SKIN.line, opacity = 0.6) {
    this.soft.raw(`<path d="${union(parts, this.art.u(widthPx))}" fill="${color}" opacity="${opacity}"/>`);
    return this;
  }
}

// ---------- shared anatomy ----------

/**
 * Somites: a row of small blocks just inside the back, between two places
 * along the spine's samples. `count` blocks, shrinking toward the tail.
 */
function somites(pen, samples, from, to, count, { depth = 0.7, taper = 0.55, opacity = 0.42 } = {}) {
  const { soft } = pen;
  const pts = samples.slice(from, to + 1);
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[lens.length - 1];
  // Blocks shrink toward the tail, so they are spaced by a tapering step.
  const steps = [];
  for (let i = 0; i < count; i++) steps.push(1 - (1 - taper) * (i / Math.max(1, count - 1)));
  const sum = steps.reduce((a, b) => a + b, 0);
  let s = 0;
  for (let i = 0; i < count; i++) {
    const step = (steps[i] / sum) * total;
    const mid = s + step / 2;
    s += step;
    let j = 1;
    while (j < lens.length - 1 && lens[j] < mid) j++;
    const t = (mid - lens[j - 1]) / (lens[j] - lens[j - 1] || 1);
    const a = pts[j - 1];
    const b = pts[j];
    const r = a[2] + (b[2] - a[2]) * t;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dl = Math.hypot(dx, dy) || 1;
    // The back is on the outside of the curve: to the right of the direction of travel.
    const c = [a[0] + dx * t + (dy / dl) * r * depth, a[1] + dy * t - (dx / dl) * r * depth];
    const along = step * 0.33;
    const across = Math.min(r * 0.15, step * 0.46);
    const rot = (Math.atan2(dy, dx) * 180) / Math.PI;
    soft.shape(ellipseD(pen.at(c), along * pen.k, across * pen.k, rot), SKIN.light, { stroke: SKIN.line, widthPx: 0.45, opacity });
  }
}

/**
 * The cord (or the stalk before it): a paler tube that leaves the belly and
 * fades out at its far end. `front` are body parts that pass in front of it.
 */
function cord(pen, parts, thick, fade, front = null) {
  const { soft } = pen;
  pen.masked(pen.fadeMask(fade[0], fade[1]), () => {
    soft.outline(parts);
    pen.form(parts, thick, { colors: PALE, glow: 0.6 });
  });
  if (front) soft.overlapLine(front, parts);
}

// ---------- week 3: the blastocyst (stage 5, hatched and attaching) ----------
// Units: micrometres. A hollow ball 150 µm across with no shell around it (it
// has hatched), slightly flattened on the side that is sinking into the lining
// (drawn downward, toward the palm), where its wall thickens into a cap.

function design3() {
  const ball = [
    cap([-6, -2], 69, [6, -2], 69),
    // The thickened cap of the wall where it attaches: a slightly uneven, flatter foot.
    disc([-24, 58.5], 10),
    disc([-1, 61], 10),
    disc([23, 58.5], 10),
  ];
  // The inner cell mass: a low mound of cells pressed against the wall on the attaching side.
  const cells = [
    [-23, 25, 10],
    [-5, 26.5, 11],
    [13, 25.5, 10.5],
    [28, 20, 8.5],
    [-32, 37, 10],
    [-15, 42, 11],
    [3, 43, 11.5],
    [21, 40, 10.5],
    [36, 32, 9],
  ];
  return { measure: ball, extent: ball, ball, cells };
}

/** How far a ray from the origin travels before leaving a set of capsules (figure units). */
function rayOut(parts, c, s) {
  let lo = 0;
  let hi = 400;
  const inside = (t) =>
    parts.some((p) => {
      const vx = p.b[0] - p.a[0];
      const vy = p.b[1] - p.a[1];
      const len2 = vx * vx + vy * vy;
      const u = len2 ? Math.max(0, Math.min(1, ((c * t - p.a[0]) * vx + (s * t - p.a[1]) * vy) / len2)) : 0;
      return Math.hypot(c * t - p.a[0] - vx * u, s * t - p.a[1] - vy * u) <= p.ra + (p.rb - p.ra) * u;
    });
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (inside(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

function paint3(pen, d) {
  const { soft } = pen;
  const ball = pen.caps(d.ball);
  soft.outline(ball);
  pen.form(ball, 150, { glow: 0.4 });

  // The wall: a single layer of flat cells, thickening to a cap on the attaching side.
  const wall = (deg) => 6.5 + 7.5 * Math.max(0, Math.sin(rad(deg))) ** 2;
  const smooth = d.ball.slice(0, 1);
  const edge = [];
  for (let i = 0; i < 48; i++) {
    const deg = (i / 48) * 360;
    const c = Math.cos(rad(deg));
    const s = Math.sin(rad(deg));
    const r = rayOut(smooth, c, s) - wall(deg);
    edge.push([c * r, s * r]);
  }
  // The fluid-filled cavity that takes up most of the ball: lighter and glassy.
  const cavity = closedD(edge.map((p) => pen.at(p)));
  soft.shape(cavity, FLUID.base, { stroke: SKIN.line, widthPx: 0.7, opacity: 0.95 });
  const clip = soft.clip(cavity);
  const inCavity = (p, rx, ry, fill, opacity, blur) => {
    const [x, y] = pen.at(p);
    soft.raw(
      `<g clip-path="url(#${clip})"><ellipse cx="${n4(x)}" cy="${n4(y)}" rx="${n4(pen.mm(rx))}" ry="${n4(pen.mm(ry))}" fill="${fill}" opacity="${opacity}" filter="url(#${pen.art.blur(pen.mm(blur))})"/></g>`,
    );
  };
  inCavity([-24, -30], 30, 22, '#FFFFFF', 0.9, 11);
  inCavity([34, 12], 34, 44, SKIN.base, 0.55, 15);
  inCavity([0, 52], 60, 14, SKIN.shade, 0.35, 8);

  // Fine seams between the wall's cells, all the way round.
  const seams = 36;
  for (let i = 0; i < seams; i++) {
    const deg = ((i + 0.5) / seams) * 360 + 3 * Math.sin(i * 2.4);
    const c = Math.cos(rad(deg));
    const s = Math.sin(rad(deg));
    const outer = rayOut(d.ball, c, s);
    const inner = rayOut(smooth, c, s) - wall(deg);
    pen.stroke(
      [
        [c * (inner + 0.4), s * (inner + 0.4)],
        [c * (outer - 1.5), s * (outer - 1.5)],
      ],
      0.5,
      0.42,
    );
  }

  // The inner cell mass, cell by cell, the far row first, in a softer line than the outline.
  const cells = d.cells.map(([x, y, r]) => pen.caps([disc([x, y], r)]));
  const ink = soft.ink;
  soft.ink = mix(OUTLINE, SKIN.line, 0.55);
  soft.outline(cells.flat(), 0.55);
  cells.forEach((cell, i) => {
    if (i > 0) soft.overlapLine(cell, cells.slice(0, i).flat(), 0.5);
    pen.form(cell, 22, { colors: WARM, glow: 0.6, dx: -pen.mm(1.2), dy: -pen.mm(1.7), blur: pen.mm(2.6), shrink: pen.mm(4.6) });
  });
  soft.ink = ink;
  pen.glow([2, 34], 40, 20, SKIN.blush, 0.2, 9, cells.flat());
}

// ---------- week 4: the embryonic disc (stage 6), edge-on between its two sacs ----------
// Units: micrometres. A cutaway seen edge-on: the two-layered disc, 200 µm
// long and 40 µm thick and gently domed; the amnion, a small fluid-filled dome
// above it; the yolk sac, a balloon below; and a short connecting stalk at the
// future tail end (left). The primitive streak lies on the disc's upper face
// and cannot be seen from the edge, so it is left out, as the reference allows.

function design4() {
  const plate = tube(
    [
      [-88, 7, 12],
      [-48, -1, 18.5],
      [0, -4, 20],
      [48, -1, 18.5],
      [88, 7, 12],
    ],
    4,
  );
  const amnion = [cap([-55, -22], 41, [55, -22], 41), cap([-38, -38], 40, [38, -38], 40)];
  const yolk = [cap([-52, 46], 46, [52, 46], 46), disc([0, 92], 108)];
  const stalk = tube(
    [
      [-84, -14, 17],
      [-112, -38, 15.5],
      [-134, -70, 14],
      [-146, -100, 13],
    ],
    3,
  );
  return { measure: plate, extent: [...plate, ...amnion, ...yolk, ...stalk], plate, amnion, yolk, stalk };
}

function paint4(pen, d) {
  const { soft } = pen;
  const plate = pen.caps(d.plate);
  const amnion = pen.caps(d.amnion);
  const yolk = pen.caps(d.yolk);
  const stalk = pen.caps(d.stalk);
  const sacs = [...amnion, ...yolk];

  soft.outline([...sacs, ...plate]);
  // The stalk that ties the tail end to the outer shell, fading away toward it.
  cord(pen, stalk, 30, [
    [-124, -56],
    [-150, -112],
  ]);
  // Each sac in section: its thin wall, then the fluid it holds.
  const wall = 5.2;
  for (const [sac, raw, light] of [
    [yolk, d.yolk, [-36, 70]],
    [amnion, d.amnion, [-30, -50]],
  ]) {
    pen.form(sac, 160, { colors: PALE, glow: 0.2 });
    const inner = pen.caps(raw, -wall);
    pen.rim(inner, 0.55, SKIN.line, 0.5);
    pen.form(inner, 200, { colors: FLUID, glow: 0.8 });
    pen.glow(light, 46, 30, '#FFFFFF', 0.75, 16, inner);
  }
  pen.glow([46, 140], 58, 46, SKIN.base, 0.4, 20, pen.caps(d.yolk, -wall));

  // The disc itself: the thick upper layer (epiblast) on the thin lower one (hypoblast).
  soft.overlapLine(plate, sacs);
  pen.form(plate, 40, { colors: WARM, glow: 0.5 });
  const seam = spline(
    [
      [-92, 13, 0],
      [-48, 8, 0],
      [0, 6.5, 0],
      [48, 8, 0],
      [92, 13, 0],
    ],
    4,
  ).map(([x, y]) => [x, y]);
  pen.glow([0, 13], 86, 5, SKIN.light, 0.6, 2.5, plate);
  pen.stroke(seam, 0.6, 0.6);
  pen.glow([-10, -12], 70, 6, SKIN.light, 0.45, 4, plate);
  // The tall cells of the upper layer, standing side by side.
  for (let i = -6; i <= 6; i++) {
    const x = i * 12.5;
    const top = -4 + (x * x) / 700 - 17.5 + Math.abs(x) * 0.045;
    const bottom = 6.5 + (x * x) / 1250;
    pen.stroke(
      [
        [x, top + 3.5],
        [x * 1.005, bottom - 1.5],
      ],
      0.45,
      0.18,
    );
  }
}

// ---------- week 5: the neurula (stage 9) on its yolk sac ----------
// Units: micrometres. Seen from the side and a little above, head to the
// right: a slipper-shaped embryo 2 mm long lying on the round yolk sac, its
// back gently hollowed, the amnion arching over it. The neural folds stand up
// along the back with an open groove between them, widest at the head end.

function design5() {
  const body = tube(
    [
      [-905, -34, 95],
      [-660, 14, 148],
      [-360, 50, 138],
      [-60, 62, 128],
      [240, 46, 150],
      [510, 2, 198],
      [745, -66, 228],
      [802, -84, 198],
    ],
    4,
  );
  // The small swelling under the head end that holds the forming heart.
  const heart = [cap([560, 196], 108, [690, 150], 96)];
  // The yolk sac: the whole underside of the embryo opens onto it.
  const yolk = [cap([-330, 330], 200, [220, 330], 200), disc([-55, 815], 690)];
  const stalk = tube(
    [
      [-925, -40, 66],
      [-940, -170, 58],
      [-930, -300, 50],
      [-905, -410, 44],
    ],
    3,
  );
  // The amnion's arch (a veil, not a capsule): its highest point, for the bounds.
  const amnionTop = [disc([-40, -478], 1)];
  return { measure: body, extent: [...body, ...heart, ...yolk, ...stalk, ...amnionTop], body, heart, yolk, stalk };
}

function paint5(pen, d) {
  const { soft } = pen;
  const body = pen.caps(d.body);
  const heart = pen.caps(d.heart);
  const yolk = pen.caps(d.yolk);
  const stalk = pen.caps(d.stalk);
  const embryo = [...body, ...heart];

  // The amnion: a thin veil arching over the back from the tail end to the head end.
  const veil = [
    [-992, -30],
    [-930, -250],
    [-700, -400],
    [-380, -465],
    [-40, -478],
    [330, -452],
    [680, -380],
    [900, -270],
    [996, -110],
  ];
  const arch = curve(veil.map((p) => pen.at(p)));
  soft.shape(`${arch} L ${pen.at([600, 80]).map(n4).join(' ')} L ${pen.at([-700, 80]).map(n4).join(' ')} Z`, FLUID.base, { opacity: 0.85 });
  pen.glow([-330, -300], 300, 90, '#FFFFFF', 0.9, 60);
  soft.line(arch, 1, 0.75, OUTLINE);
  soft.line(curve(veil.slice(1, 8).map(([x, y]) => pen.at([x * 0.965, y * 0.93 + 4]))), 0.6, 0.35);

  soft.outline([...yolk, ...embryo]);
  // The connecting stalk leaves the tail end.
  cord(pen, stalk, 120, [
    [-935, -250],
    [-895, -440],
  ]);

  // The yolk sac: a pale balloon.
  pen.form(yolk, 1400, { colors: PALE, glow: 0.45 });
  pen.glow([-300, 620], 300, 280, '#FFFFFF', 0.55, 140, yolk);
  pen.glow([230, 1080], 420, 300, SKIN.base, 0.35, 160, yolk);

  // The embryo lying on it.
  soft.overlapLine(embryo, yolk);
  pen.form(embryo, 330, { glow: 0.45 });
  pen.glow([630, 185], 110, 90, HEART, 0.6, 42, heart);
  pen.glow([600, 150], 46, 36, SKIN.light, 0.5, 22, heart);
  // The heart bulge sits under the head fold: a soft crease where the head overhangs it.
  pen.stroke(
    [
      [468, 172],
      [560, 118],
      [668, 82],
      [770, 78],
    ],
    0.8,
    0.5,
  );

  // The neural plate: two raised folds with the open groove between them.
  // The far fold, the groove, the near fold, from the tail end to the head.
  const mid = [
    [-730, -36],
    [-420, 2],
    [-80, 20],
    [230, 2],
    [470, -52],
    [640, -118],
  ];
  const farFold = mid.map(([x, y], i) => [x - 6, y - 40 - i * 5]);
  const nearFold = mid.map(([x, y], i) => [x + 8, y + 44 + i * 5]);
  // Light on the crest of each fold.
  for (const [fold, o] of [
    [farFold, 0.55],
    [nearFold, 0.8],
  ]) {
    soft.line(curve(fold.map((p) => pen.at(p))), 2.4, o, SKIN.light);
  }
  // At the head end the folds part widely around the open brain plate.
  const brainFar = [
    [640, -146],
    [730, -232],
    [850, -262],
    [950, -200],
  ];
  const brainNear = [
    [640, -64],
    [760, -40],
    [880, -44],
    [972, -96],
  ];
  soft.line(curve(brainFar.map((p) => pen.at(p))), 2.6, 0.55, SKIN.light);
  soft.line(curve(brainNear.map((p) => pen.at(p))), 2.6, 0.8, SKIN.light);
  soft.shape(closedD([[640, -112], [740, -176], [850, -200], [928, -160], [880, -100], [760, -84]].map((p) => pen.at(p))), SKIN.shade, { opacity: 0.5 });
  pen.stroke(mid, 1, 0.6);
  pen.stroke(
    [
      [640, -118],
      [740, -180],
      [850, -204],
      [930, -162],
    ],
    0.8,
    0.5,
  );
  pen.stroke(
    [
      [640, -108],
      [760, -84],
      [880, -98],
      [930, -150],
    ],
    0.8,
    0.5,
  );
  // The first three pairs of somites, beside the groove near the middle.
  for (const x of [-190, -80, 30]) {
    pen.spot([x + 10, 112 + (x + 80) * -0.02], 40, 27, SKIN.light, { stroke: SKIN.line, widthPx: 0.6, opacity: 0.85 });
    pen.spot([x, -62 + (x + 80) * -0.02], 37, 19, SKIN.light, { stroke: SKIN.line, widthPx: 0.55, opacity: 0.65 });
  }
  // The primitive streak still marks the tail end.
  pen.stroke(
    [
      [-900, -52],
      [-820, -44],
      [-740, -34],
    ],
    0.8,
    0.45,
  );
}

// ---------- week 6: the C-shaped embryo (stage 13) ----------
// Units: pixels of the stage-13 photograph (400 × 300).

function design6() {
  const spine = spline(
    [
      [236, 79, 23],
      [262, 80, 35],
      [290, 82, 45],
      [312, 92, 47],
      [318, 118, 44],
      [317, 150, 45],
      [308, 185, 52],
      [296, 208, 56],
      [255, 216, 61],
      [210, 212, 65],
      [165, 198, 66],
      [125, 178, 60],
      [75, 150, 42],
      [63, 112, 36],
      [68, 84, 37],
      [88, 70, 27],
      [108, 76, 19],
      [126, 96, 12.5],
      [135, 115, 11],
      [139.5, 127, 9.5],
    ],
    4,
  );
  // The body up to the root of the tail, and the tail that curls forward under the belly.
  const body = [...chainOf(spine.slice(0, 63)), disc([108, 108], 15)];
  const tail = chainOf(spine.slice(60));
  const heart = [cap([192, 155], 33, [215, 153], 32)];
  // Three arch ridges under the head: mandibular, hyoid and a small third.
  const arches = [cap([296, 134], 12, [254, 137], 11.5), cap([296, 153], 10, [260, 159], 9.5), cap([292, 171], 7.5, [266, 174], 6.5)];
  // The short, thick stalk from the lower belly, toward the yolk sac.
  const stalk = tube(
    [
      [166, 140, 15],
      [167, 112, 19],
      [169, 84, 19],
      [171, 62, 16],
    ],
    3,
  );
  const main = [...body, ...tail, ...heart];
  return { measure: [...main, ...arches], extent: [...main, ...arches, ...stalk], spine, body, tail, heart, arches, stalk, main };
}

function paint6(pen, d, fine) {
  const { soft } = pen;
  const main = pen.caps(d.main);
  const far = pen.caps([...d.body, ...d.heart]);
  const tail = pen.caps(d.tail);
  const arches = d.arches.map((a) => pen.caps([a]));
  const stalk = pen.caps(d.stalk);

  soft.outline([...main, ...arches.flat()]);
  cord(
    pen,
    stalk,
    38,
    [
      [168, 96],
      [172, 50],
    ],
    tail,
  );
  pen.form(main, 125);

  // The heart: the upper of the two bulges inside the curve, and the liver below it.
  pen.glow([222, 176], 30, 16, SKIN.shade, 0.5, 9, main);
  pen.glow([203, 150], 31, 27, HEART, 0.62, 12, main);
  pen.glow([194, 140], 17, 12, SKIN.light, 0.6, 7, main);
  pen.glow([176, 196], 36, 24, LIVER, 0.42, 14, main);
  pen.glow([166, 186], 16, 10, SKIN.light, 0.35, 8, main);
  // Light through the thin roof of the brain.
  pen.glow([296, 84], 32, 22, SKIN.light, 0.5, 12, main);
  pen.glow([330, 150], 14, 34, SKIN.light, 0.3, 10, main);
  // The eye: no more than a pale bump under the skin on the side of the forebrain.
  pen.glow([247, 78], 7.5, 7.5, SKIN.light, 0.9, 2.4, main);
  if (fine) pen.glow([249.5, 81], 8, 7, SKIN.shade, 0.28, 2.2, main).glow([246.5, 77.5], 5.5, 5.5, SKIN.light, 0.9, 1.6, main);

  // The arch ridges, each over the one behind, growing out of the side of the head.
  arches.forEach((arch, i) => {
    const root = d.arches[i].a;
    pen.limb(arch, [...main, ...arches.slice(0, i).flat()], 22, { root: [root[0] + 4, root[1]], rootR: [7, 30], line: 0.75 });
  });
  if (fine) {
    // The hollow behind the arches.
    pen.glow([270, 190], 6, 12, SKIN.shade, 0.7, 3.5, main);
    pen.stroke(
      [
        [264, 183],
        [267, 192],
        [272, 200],
      ],
      0.65,
      0.45,
    );
  }
  // The tail, curled forward: its inner edge shows against the body.
  pen.limb(tail, far, 26, { root: [90, 72], rootR: [14, 40], line: 0.9 });
  pen.glow([112, 104], 9, 7, SKIN.shade, 0.75, 3, far);

  if (fine) {
    // The upper limb bud: a low ridge on the flank beside the heart and liver.
    pen.glow([148, 224], 30, 9.5, SKIN.light, 0.75, 4, main);
    pen.stroke(
      [
        [126, 226],
        [140, 237],
        [157, 243],
        [174, 242],
      ],
      0.7,
      0.42,
    );
    // The lower limb bud: only the faintest swelling near the tail end.
    pen.glow([50, 126], 8, 15, SKIN.light, 0.5, 5, main);
    pen.glow([57, 132], 5, 13, SKIN.shade, 0.25, 4, main);
    // About thirty pairs of somites along the back, down into the tail.
    somites(pen, d.spine, 23, 75, 30, { taper: 0.5 });
  }
}

// ---------- week 7: stage 15 ----------
// Units: pixels of the stage-15 photograph (400 × 300).

function design7() {
  // The head: about two fifths of the length, bent forward onto the chest.
  const head = [
    ...tube(
      [
        [208, 96, 20],
        [226, 80, 32],
        [255, 66, 41],
        [290, 66, 40],
        [305, 82, 34],
        [298, 110, 28],
        [315, 152, 34],
      ],
      4,
    ),
    // The first and second arches under it.
    cap([225, 112], 13, [250, 116], 19),
    disc([266, 110], 38),
    disc([280, 150], 36),
  ];
  const spine = spline(
    [
      [315, 152, 34],
      [300, 195, 50],
      [262, 212, 62],
      [215, 208, 69],
      [170, 200, 68],
      [130, 180, 62],
      [95, 150, 55],
      [78, 122, 38],
      [74, 98, 25],
      [84, 82, 18],
      [100, 72, 14],
      [125, 61, 8.5],
      [150, 55.5, 5],
      [170, 52, 2.8],
      [178, 50.5, 1.4],
    ],
    4,
  );
  // The trunk and its long, pointed tail, with the heart and liver bulging inside the curve.
  const trunk = [...chainOf(spine), cap([188, 168], 40, [212, 162], 38), disc([150, 168], 36)];
  const tail = chainOf(spine.slice(34));
  const cordParts = tube(
    [
      [166, 138, 23],
      [172, 104, 21],
      [180, 76, 19],
      [187, 52, 17],
    ],
    3,
  );
  // The arm: a short paddle ending in a round hand plate. The leg bud: shorter and blunter.
  const arm = [cap([234, 218], 15, [212, 212], 15), disc([188, 206], 27)];
  const leg = [cap([98, 104], 21, [112, 88], 17)];
  const body = [...head, ...trunk];
  return { measure: body, extent: [...body, ...cordParts, ...arm, ...leg], spine, head, trunk, tail, cord: cordParts, arm, leg };
}

function paint7(pen, d, fine) {
  const { soft } = pen;
  const head = pen.caps(d.head);
  const trunk = pen.caps(d.trunk);
  const tail = pen.caps(d.tail);
  const cordParts = pen.caps(d.cord);
  const arm = pen.caps(d.arm);
  const leg = pen.caps(d.leg);

  soft.outline([...head, ...trunk, ...arm, ...leg]);
  cord(
    pen,
    cordParts,
    44,
    [
      [179, 82],
      [189, 40],
    ],
    tail,
  );
  pen.form([...trunk, ...head], 140);
  // The heart bulge and the liver bulge below it, still large between the head and the cord.
  pen.glow([204, 160], 36, 30, HEART, 0.62, 14, trunk);
  pen.glow([196, 148], 18, 13, SKIN.light, 0.5, 8, trunk);
  pen.glow([150, 172], 30, 28, LIVER, 0.42, 14, trunk);
  if (fine) somites(pen, d.spine, 3, 52, 34, { taper: 0.26 });

  // The head, bent forward so that the face rests on the heart bulge.
  pen.limb(head, [...trunk, ...cordParts], 120, { root: [326, 160], rootR: [34, 84], line: 1 });
  pen.glow([282, 56], 30, 16, SKIN.light, 0.45, 10, head);
  // The eye: the lens has closed inside it, but its pigment is only starting. A pale gray ring.
  pen.spot([240, 90], 7.6, 7.6, SKIN.light, { stroke: EYE_PALE, widthPx: fine ? 0.95 : 0.7 });
  if (fine) {
    pen.spot([240, 90], 2.2, 2.2, EYE_PALE, { opacity: 0.45 });
    // The nasal pit: a shallow oval dimple with a low rim, at the front of the head.
    pen.spot([203, 105], 4.4, 2.8, SKIN.shade, { rot: 40, stroke: SKIN.line, widthPx: 0.5, opacity: 0.85 });
    // The mouth: the gap between the upper and the larger lower part of the first arch.
    pen.stroke(
      [
        [236, 128],
        [250, 130],
        [264, 128],
      ],
      0.8,
      0.6,
    );
    // The groove between the first arch and the large second one.
    pen.stroke(
      [
        [248, 149],
        [267, 144],
        [286, 138],
      ],
      0.7,
      0.5,
    );
    pen.glow([262, 186], 5, 4, SKIN.shade, 0.6, 2.5, head);
  }

  pen.limb(leg, trunk, 40, { root: [92, 116], rootR: [8, 26] });
  pen.limb(arm, trunk, 46, { root: [244, 221], rootR: [8, 34] });
  if (fine) pen.glow([182, 200], 14, 12, SKIN.light, 0.4, 6, arm);
}

// ---------- week 8: stage 17 ----------
// Units: pixels of the stage-17 photograph (400 × 300).

function design8() {
  // The head and neck: as much of the side view as the rest of the body.
  const head = [
    cap([198, 104], 26, [262, 80], 55),
    cap([262, 80], 55, [282, 100], 65),
    cap([282, 100], 65, [300, 150], 60),
    // The swelling beside the nose, and the short lower jaw.
    disc([208, 136], 13),
    disc([224, 140], 13),
    cap([226, 150], 13, [246, 160], 14),
  ];
  const spine = spline(
    [
      [300, 150, 60],
      [298, 195, 63],
      [255, 210, 64],
      [205, 215, 60],
      [160, 215, 52],
      [125, 205, 44],
      [95, 185, 40],
      [80, 162, 27],
    ],
    4,
  );
  // The trunk, thicker and more box-like, with a heart bulge and the larger liver bulge; the tail a short stub.
  const trunk = [
    ...chainOf(spine),
    cap([200, 182], 34, [226, 178], 30),
    disc([150, 200], 40),
    ...tube(
      [
        [68, 148, 14],
        [72, 135, 7],
        [77, 127, 3.2],
      ],
      3,
    ),
  ];
  // A thick cord from the middle of the belly, widest where it meets it.
  const cordParts = tube(
    [
      [146, 178, 38],
      [146, 142, 33.5],
      [146, 102, 32],
      [147, 60, 31],
    ],
    3,
  );
  // The arm points forward across the heart bulge and ends in a hand plate; the leg ends in a plain foot plate.
  const arm = [cap([254, 218], 15, [216, 212], 13.5), disc([190, 208], 24)];
  const leg = tube(
    [
      [99, 194, 13.5],
      [96, 166, 12],
      [93, 141, 13.5],
    ],
    3,
  );
  const body = [...head, ...trunk];
  return { measure: body, extent: [...body, ...cordParts, ...arm, ...leg], spine, head, trunk, cord: cordParts, arm, leg };
}

function paint8(pen, d, fine) {
  const { soft } = pen;
  const head = pen.caps(d.head);
  const trunk = pen.caps(d.trunk);
  const cordParts = pen.caps(d.cord);
  const arm = pen.caps(d.arm);
  const leg = pen.caps(d.leg);

  soft.outline([...head, ...trunk, ...arm, ...leg]);
  cord(pen, cordParts, 66, [
    [146, 100],
    [147, 36],
  ]);
  pen.form([...trunk, ...head], 135);
  // A heart bulge, and the larger liver bulge below it.
  pen.glow([210, 180], 30, 22, HEART, 0.55, 12, trunk);
  pen.glow([162, 212], 44, 30, LIVER, 0.42, 16, trunk);
  // Somite bumps remain only over the lower back.
  if (fine) somites(pen, d.spine, 17, 30, 9, { taper: 0.7, depth: 0.74 });

  // The head, bent forward on the chest.
  pen.limb(head, [...trunk, ...cordParts], 135, { root: [318, 176], rootR: [36, 92], line: 1 });
  pen.glow([292, 66], 40, 22, SKIN.light, 0.4, 12, head);
  // The eye: dark now, wide open, without lids.
  pen.spot([232, 116], 10, 9.5, EYE_DARK, { opacity: 0.88 });
  pen.spot([230.6, 114.6], 4.2, 4, mix(EYE_DARK, '#FFFFFF', 0.42), { opacity: 0.85 });
  // The mouth, between the nose and the short lower jaw.
  pen.stroke(
    [
      [203, 148.5],
      [215, 150.5],
      [228, 149],
      [239, 146],
    ],
    fine ? 0.9 : 0.6,
    0.65,
    OUTLINE,
  );
  if (fine) {
    // Shallow grooves above and below the eye: the first hint of eyelids.
    pen.stroke(
      [
        [220.5, 106],
        [231, 102.5],
        [243, 107],
      ],
      0.6,
      0.38,
    );
    pen.stroke(
      [
        [221, 126],
        [232, 129.5],
        [243.5, 125],
      ],
      0.6,
      0.38,
    );
    // Six tiny bumps ringing the groove that will be the ear canal, very low on the neck.
    pen.stroke(
      [
        [252, 163],
        [255, 174],
        [261, 185],
      ],
      0.7,
      0.55,
    );
    for (const [x, y] of [
      [247.5, 162],
      [249.5, 172.5],
      [254.5, 183.5],
      [257, 160.5],
      [260.5, 170.5],
      [266, 181],
    ])
      pen.spot([x, y], 2.3, 2.3, SKIN.light, { stroke: SKIN.line, widthPx: 0.4, opacity: 0.6 });
  }

  pen.limb(leg, trunk, 26, { root: [100, 202], rootR: [5, 22] });
  pen.limb(arm, trunk, 40, { root: [264, 220], rootR: [10, 46] });
  if (fine) {
    // Five finger rays fanning out in the hand plate.
    for (const deg of [130, 155, 180, 205, 230]) pen.stroke([polar([206, 209], 6, deg), polar([206, 209], 33, deg)], 0.6, 0.36);
  }
}

// ---------- week 9: stage 20 ----------
// Units: pixels of the stage-20 photograph (400 × 300).

function design9() {
  // A large rounded head, starting to lift off the chest; a short nose with a tip; a small lower jaw near the chest.
  const head = [cap([290, 125], 92, [293, 165], 80), cap([222, 120], 22, [232, 152], 21), disc([201.5, 113], 5), disc([207, 128], 5), disc([214, 147], 7.5)];
  const spine = spline(
    [
      [262, 205, 58],
      [215, 205, 61],
      [175, 200, 64],
      [135, 194, 66],
      [100, 194, 58],
      [72, 181, 46],
    ],
    4,
  );
  // The straighter trunk, with a tiny tail stub at the base of the spine.
  const trunk = [...chainOf(spine), cap([34, 153], 6, [37, 144], 3.5)];
  // A thick cord: loops of gut fill its base and make a bulge where it joins the belly.
  const cordParts = tube(
    [
      [100, 140, 27],
      [97, 113, 31],
      [93, 88, 26],
      [90, 62, 21],
    ],
    3,
  );
  // The arm, bent a little at the elbow, with stubby fingers still joined by webbing.
  const arm = [
    ...tube(
      [
        [207, 199, 17],
        [189, 183, 17],
        [180, 150, 15],
        [174, 128, 12.5],
      ],
      3,
    ),
    disc([169, 119], 10.5),
    ...[-36, -12, 12, 36].map((a) => cap(polar([169, 119], 7, 224 + a), 3.8, polar([169, 119], 12.6, 224 + a), 3.4)),
  ];
  // The shorter leg, ending in a fan-shaped foot plate whose rim is just starting to notch.
  const leg = [
    ...tube(
      [
        [61, 187, 19],
        [57, 160, 17],
        [55, 136, 15.5],
        [52, 121, 14],
      ],
      3,
    ),
    disc([51, 104], 21.5),
    ...[150, 174, 198, 222, 246].map((a) => disc(polar([51, 104], 19.5, a), 4.6)),
  ];
  const body = [...head, ...trunk];
  return { measure: body, extent: [...body, ...cordParts, ...arm, ...leg], spine, head, trunk, cord: cordParts, arm, leg };
}

function paint9(pen, d, fine) {
  const { soft } = pen;
  const head = pen.caps(d.head);
  const trunk = pen.caps(d.trunk);
  const cordParts = pen.caps(d.cord);
  const arm = pen.caps(d.arm);
  const leg = pen.caps(d.leg);

  soft.outline([...head, ...trunk, ...arm, ...leg]);
  cord(pen, cordParts, 56, [
    [93, 90],
    [88, 42],
  ]);
  pen.form([...trunk, ...head], 150);
  // A rounded belly with a broad liver bulge; the heart bulge is smaller now.
  pen.glow([150, 176], 50, 32, LIVER, 0.3, 18, trunk);
  pen.glow([200, 172], 22, 20, HEART, 0.38, 10, trunk);

  // The head, bent forward, its chin still close to the chest.
  pen.limb(head, trunk, 170, { root: [318, 236], rootR: [50, 120], line: 1 });
  pen.glow([226, 140], 14, 12, SKIN.blush, 0.3, 6, head);
  // The eye: dark and still open, framed by short lid folds that cover only its rim.
  pen.spot([235, 110], 11.5, 10, EYE_DARK, { opacity: 0.88 });
  pen.spot([233.2, 108.2], 4.6, 4.2, mix(EYE_DARK, '#FFFFFF', 0.42), { opacity: 0.85 });
  pen.stroke(
    [
      [221.5, 105],
      [234, 97.5],
      [247.5, 103.5],
    ],
    fine ? 0.9 : 0.6,
    0.7,
    OUTLINE,
  );
  pen.stroke(
    [
      [222.5, 116.5],
      [235, 122.5],
      [247.5, 115.5],
    ],
    fine ? 0.9 : 0.6,
    0.6,
    OUTLINE,
  );
  // A small, simple ear, very low: by the jaw and neck, far below the eye.
  pen.spot([244, 167], 8, 5.5, SKIN.light, { rot: 20, stroke: SKIN.line, widthPx: fine ? 0.8 : 0.6, opacity: 0.9 });
  if (fine) {
    pen.spot([243, 167.2], 3.6, 2, SKIN.shade, { rot: 20, opacity: 0.9 });
    // The mouth: a closed line above the small lower jaw.
    pen.stroke(
      [
        [204.5, 137.5],
        [210.5, 139.5],
        [217, 138],
      ],
      0.75,
      0.65,
    );
    // The groove above the tip of the nose.
    pen.stroke(
      [
        [203, 105.5],
        [207, 107.5],
      ],
      0.6,
      0.45,
    );
  }

  pen.limb(leg, [...trunk, ...cordParts], 34, { root: [63, 198], rootR: [8, 34] });
  pen.limb(arm, [...trunk, ...head], 32, { root: [212, 204], rootR: [10, 36] });
  if (fine) {
    // Toe rays in the fan of the foot, and the webbing between the fingers.
    for (const deg of [150, 174, 198, 222, 246]) pen.stroke([polar([56, 107], 8, deg), polar([51, 104], 19, deg)], 0.55, 0.36);
    for (const a of [-24, 0, 24]) pen.stroke([polar([169, 119], 6.5, 224 + a), polar([169, 119], 11, 224 + a)], 0.5, 0.4);
  }
}

// ---------- week 10: stage 23, the last day of the embryonic period ----------
// Units: pixels of the stage-23 photograph (400 × 308).

function design10() {
  // A large round head, a small nose, closed lips and a short chin lifting off the chest; a short neck.
  const head = [
    cap([298, 122], 74, [296, 148], 73),
    cap([296, 148], 73, [285, 178], 68),
    cap([234, 128], 16, [236, 152], 19),
    cap([213, 127.5], 5, [222, 126], 6.5),
    disc([212.5, 142], 5),
    disc([218, 157], 8),
  ];
  const spine = spline(
    [
      [245, 208, 50],
      [200, 205, 56],
      [160, 200, 60],
      [118, 192, 50],
      [78, 172, 37],
    ],
    4,
  );
  const trunk = chainOf(spine);
  // The cord, thick near the belly: loops of gut still sit inside its base.
  const cordParts = tube(
    [
      [128, 148, 26],
      [136, 124, 24.5],
      [148, 105, 19.5],
      [160, 92, 15.5],
    ],
    3,
  );
  // The arm: shoulder, elbow and wrist, the forearm raised and the hand in front of the face, fingers separate.
  const arm = [
    ...tube(
      [
        [215, 219, 15.5],
        [197, 203, 15],
        [181, 187, 14.5],
        [184, 165, 12],
        [189, 146, 10.5],
      ],
      3,
    ),
    cap([189, 146], 10, [182, 131], 9.5),
    ...[-33, -11, 11, 33].map((a, i) => cap(polar([182, 131], 6, 238 + a), 3, polar([182, 131], 18.5 - Math.abs(i - 1.5) * 1.5, 238 + a), 2.7)),
    cap([190, 137], 3.1, [197.5, 125], 2.7),
  ];
  // The leg: thigh, knee, lower leg and ankle, and a foot with separate toes.
  const leg = [
    ...tube(
      [
        [70, 185, 21],
        [74, 158, 19],
        [79, 132, 16.5],
        [77, 110, 12],
        [72, 92, 10],
      ],
      3,
    ),
    cap([71, 90], 10.5, [88, 63], 12),
    ...[224, 250, 276, 303, 345].map((a, i) => cap(polar([88, 63], 9, a), 3.5 - i * 0.18, polar([88, 63], 17.5 - (i === 4 ? 2 : 0), a), 3.2 - i * 0.18)),
  ];
  const farLeg = tube(
    [
      [92, 152, 13],
      [97, 126, 11.5],
      [95, 100, 9],
    ],
    3,
  );
  const body = [...head, ...trunk];
  return { measure: body, extent: [...body, ...cordParts, ...arm, ...leg, ...farLeg], spine, head, trunk, cord: cordParts, arm, leg, farLeg };
}

function paint10(pen, d, fine) {
  const { soft } = pen;
  const head = pen.caps(d.head);
  const trunk = pen.caps(d.trunk);
  const cordParts = pen.caps(d.cord);
  const arm = pen.caps(d.arm);
  const leg = pen.caps(d.leg);
  const farLeg = pen.caps(d.farLeg);

  // The far leg, just showing behind the near one.
  soft.outline(farLeg, 0.85);
  pen.form(farLeg, 24, { colors: { ...SKIN, base: mix(SKIN.base, SKIN.shade, 0.55), light: SKIN.base }, glow: 0.3 });
  soft.outline([...head, ...trunk, ...arm, ...leg]);
  cord(pen, cordParts, 48, [
    [147, 107],
    [168, 82],
  ]);
  pen.form([...trunk, ...head], 140);
  // A round belly.
  pen.glow([150, 186], 50, 30, SKIN.blush, 0.14, 18, trunk);

  // The head: rounded, lifting toward upright on a short neck.
  pen.limb(head, trunk, 150, { root: [312, 246], rootR: [50, 112], line: 1 });
  pen.glow([233, 152], 14, 12, SKIN.blush, 0.32, 6, head);
  // The eye: the lids have grown over it and are fusing. A closed line over a soft dome.
  pen.glow([234, 135.5], 9.5, 8.5, SKIN.shade, 0.6, 3.2, head);
  pen.glow([232.5, 133.5], 5, 4.4, SKIN.light, 0.5, 2.4, head);
  pen.stroke(
    [
      [226.5, 131.5],
      [233, 137],
      [241.5, 139],
    ],
    fine ? 1 : 0.7,
    0.78,
    OUTLINE,
  );
  // The outer ear with its parts, still low.
  pen.spot([264, 188], 12, 8.5, SKIN.light, { rot: 12, stroke: SKIN.line, widthPx: fine ? 0.85 : 0.6, opacity: 0.95 });
  if (fine) {
    pen.stroke(
      [
        [256.5, 186.5],
        [261, 191.5],
        [269.5, 190.5],
      ],
      0.7,
      0.6,
    );
    // Closed lips.
    pen.stroke(
      [
        [211, 149.5],
        [217, 151],
        [223.5, 149.5],
      ],
      0.75,
      0.65,
    );
  }

  pen.limb(leg, [...trunk, ...farLeg, ...cordParts], 34, { root: [68, 196], rootR: [10, 40] });
  pen.limb(arm, [...trunk, ...head], 28, { root: [220, 224], rootR: [10, 34] });
}

// ---------- the eight figures ----------

const DESIGNS = { 3: design3, 4: design4, 5: design5, 6: design6, 7: design7, 8: design8, 9: design9, 10: design10 };
const PAINTERS = { 3: paint3, 4: paint4, 5: paint5, 6: paint6, 7: paint7, 8: paint8, 9: paint9, 10: paint10 };
const FIGURES = new Map();

/** A week's figure: its layout, and how that layout's units map to millimetres. */
function figure(week) {
  if (!FIGURES.has(week)) {
    const d = DESIGNS[week]();
    const length = lengthMm(week);
    const k = length / diameter(d.measure);
    const b = bounds(d.extent);
    FIGURES.set(week, { d, k, length, ox: (b.minX + b.maxX) / 2, oy: (b.minY + b.maxY) / 2, w: (b.maxX - b.minX) * k, h: (b.maxY - b.minY) * k });
  }
  return FIGURES.get(week);
}

/** The raw layout of a week's figure in its own units, for checking it against its reference. */
export function design(week) {
  const { d, k } = figure(week);
  return { ...d, mmPerUnit: k };
}

export function box(week) {
  const { w, h } = figure(week);
  return { w, h };
}

/** Below this many display pixels, a figure is only a soft dot the eye can find in the palm. */
const DOT_PX = 4;
/** From this many display pixels up, a figure gets its fine detail (the magnifying glass). */
const FINE_PX = 52;

function render(art, week, cx, cy, zoom) {
  const fig = figure(week);
  const px = (fig.length * zoom) / art.u(1);
  if (px < DOT_PX) {
    // A simple soft dot of about 2.5 pixels, or the figure's own size if that is bigger.
    const r = Math.max(art.u(1.25), (Math.max(fig.w, fig.h) * zoom) / 2);
    const soft = new Soft(art, SKIN);
    soft.blob(cx + art.u(0.5), cy + art.u(0.8), r * 1.15, r * 1.15, '#5A3523', 0.22, art.u(0.5));
    soft.blob(cx, cy, r, r, mix(SKIN.line, SKIN.blush, 0.35), 0.95, art.u(0.28));
    soft.blob(cx - r * 0.3, cy - r * 0.35, r * 0.45, r * 0.45, SKIN.light, 0.8, art.u(0.25));
    soft.flush();
    return;
  }
  const fine = px >= FINE_PX;
  const widthPx = Math.max(0.75, Math.min(1.5, 0.62 + px / 75));
  const pen = new Pen(art, fig, cx, cy, zoom, widthPx);
  PAINTERS[week](pen, fig.d, fine);
  pen.soft.flush();
}

/**
 * Draws the week's embryo centred on (cx, cy). In the magnifying glass
 * (scale > 1) the enlarged picture is drawn at its enlarged size rather than
 * scaled up from a sub-millimetre drawing.
 */
export function draw(art, { week, cx, cy }) {
  const zoom = art.zoom;
  if (Math.abs(zoom - 1) < 1e-9) render(art, week, cx, cy, 1);
  else art.zoomed(1 / zoom, cx, cy, () => render(art, week, cx, cy, zoom));
}
