// Fruit drawings (small). Each entry in DRAWINGS is keyed by the fruit's name
// and draws it at true size; SIZES gives the preview size (cm). See
// exemplars.mjs for the conventions and the house style.
//
// These are the first weeks: three seeds and five small fruits. The seeds are
// under 8 mm, so compose.mjs draws each of them twice: once at true size in
// the palm, where it is only a speck, and once enlarged in the magnifier.
//
// On top of art.body's light and shade, every fruit gets one more level of
// modelling: a soft half-tone where it turns from the light, a thin band of
// light reflected up from the palm along its shadowed edge, and the fine
// surface detail of the real thing.

import { INK, ellipse, mix, ovalPoints, random, shade, smoothClosed, smoothOpen, vivid } from '../kit.mjs';
import { stem } from './exemplars.mjs';

// ---------- Helpers ----------

/** How many display pixels the drawing has for one millimetre, at the current zoom. */
const pxPerMm = (art) => 1 / art.u(1);

/** Below this many display pixels long, a seed is drawn as a plain speck. */
const SPECK_PX = 12;

/**
 * Draws a magnified seed at its enlarged size instead of letting the
 * magnifier scale a sub-millimetre drawing up. The picture is the same, but
 * rough.js (which rounds hachure gaps to whole units and adds a fixed 0.3
 * unit of wobble to curves) then behaves as it does for every other fruit.
 */
function unzoomed(art, { cx, cy, L, W }, draw) {
  const z = art.zoom;
  if (Math.abs(z - 1) < 1e-9) return draw({ cx, cy, L, W });
  art.zoomed(1 / z, cx, cy, () => draw({ cx, cy, L: L * z, W: W * z }));
}

/**
 * The kit lifts every fill toward the light (vivid) but leaves ink lines
 * alone, so strokes that stand for the fruit's own color (hairs, ridges,
 * grooves, rims) are lifted here to match the fills around them.
 */
const tint = (color) => vivid(color);

/** The lit oval that art.body uses: light from the upper left. */
const litOval = (cx, cy, rx, ry) => ellipse(cx - rx * 0.2, cy - ry * 0.22, rx * 0.86, ry * 0.84);

/**
 * The soft second layer of shading: two faint shadows reaching further
 * toward the light than art.body's, so the fruit turns away from the light
 * gradually instead of at one edge.
 */
function halfTone(art, d, color, { cx, cy, rx, ry, opacity = 0.12 }) {
  art.shadowFill(d, color, { except: ellipse(cx - rx * 0.3, cy - ry * 0.32, rx * 0.86, ry * 0.84), opacity });
  art.shadowFill(d, color, { except: ellipse(cx - rx * 0.42, cy - ry * 0.44, rx * 0.84, ry * 0.82), opacity: opacity * 0.7 });
}

/** The shadow side laid over surface detail again, so the detail dims there too. */
function shadowOver(art, d, color, { cx, cy, rx, ry, opacity = 0.3 }) {
  art.shadowFill(d, color, { except: litOval(cx, cy, rx, ry), opacity });
}

/**
 * art.body's light and shade as the kit draws it, with the half-tone, for a
 * fruit whose colors go on under the shading (art.body itself still gives
 * the cast shadow and base color).
 */
function shading(art, d, { shadow, lit, cx, cy, rx, ry }) {
  halfTone(art, d, shadow, { cx, cy, rx, ry });
  art.shadowFill(d, shadow, { except: litOval(cx, cy, rx, ry), opacity: 0.45 });
  art.hatch(d, shade(shadow, -0.2), { except: ellipse(cx - rx * 0.08, cy - ry * 0.1, rx * 0.95, ry * 0.93), opacity: 0.4, angle: -50 });
  art.clipped(d, () => art.fill(ellipse(cx - rx * 0.32, cy - ry * 0.34, rx * 0.42, ry * 0.36), lit, { opacity: 0.65 }));
}

/** Points along the closed smooth curve through `pts` (the curve smoothClosed draws). */
function sampleClosed(pts, per = 6) {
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

/**
 * A thin band of light reflected up from the palm, just inside the fruit's
 * shadowed edge and fading out at both ends. `outline` is the edge as points
 * in order round it; the band follows the part facing `dir` (degrees on
 * screen, 0 = right, 90 = down), `spread` degrees either side.
 */
function rimLight(art, d, outline, cx, cy, color, { dir = 48, spread = 68, insetPx = 2.6, widthPx = 2.2, opacity = 0.55 } = {}) {
  const pts = sampleClosed(outline);
  const n = pts.length;
  const facing = pts.map(([x, y]) => {
    const a = Math.atan2(y - cy, x - cx) - (dir * Math.PI) / 180;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= (spread * Math.PI) / 180;
  });
  const start = facing.findIndex((f, i) => f && !facing[(i - 1 + n) % n]);
  if (start < 0) return;
  const band = [];
  for (let k = 0; k < n && facing[(start + k) % n]; k++) {
    const [x, y] = pts[(start + k) % n];
    const len = Math.hypot(cx - x, cy - y);
    band.push([x + ((cx - x) / len) * art.u(insetPx), y + ((cy - y) / len) * art.u(insetPx)]);
  }
  if (band.length < 6) return;
  const m = band.length;
  const line = { color: tint(color), double: false, roughness: 0.4, wobblePx: 0.5 };
  art.clipped(d, () => {
    art.ink(smoothOpen(band), { ...line, width: widthPx * 0.6, opacity: opacity * 0.6 });
    art.ink(smoothOpen(band.slice(Math.floor(m * 0.2), Math.ceil(m * 0.8))), { ...line, width: widthPx, opacity: opacity * 0.65 });
  });
}

/**
 * Points spread evenly over the visible half of a ball (a sunflower spiral),
 * seen from the front, so they crowd together toward the rim as the surface
 * turns away. Each comes with `z`: how squarely it faces us (1 middle, 0 rim).
 */
function ballPoints(cx, cy, rx, ry, n, { seed = 'ball', limit = 0.96 } = {}) {
  const rnd = random(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const z = 1 - (i + rnd()) / n;
    const r = Math.sqrt(1 - z * z);
    if (r > limit) continue;
    const a = i * 2.39996 + rnd() * 0.5;
    out.push({ x: cx + Math.cos(a) * r * rx, y: cy + Math.sin(a) * r * ry, z, r, a });
  }
  return out;
}

/** A soft patch of color: nested faint ovals, so its edge fades out. */
function softPatch(art, x, y, rx, ry, color, { opacity = 0.16, steps = 5, inner = 0.35 } = {}) {
  for (let i = 0; i < steps; i++) {
    const f = 1 - (i / Math.max(1, steps - 1)) * (1 - inner);
    art.fill(ellipse(x, y, rx * f, ry * f), color, { opacity });
  }
}

/**
 * A loose net of polygons wrapped over a round body: a jittered honeycomb
 * whose cells shrink toward the rim, as on a ball. `cell` is the spacing of
 * the flat honeycomb as a fraction of the radius; `drop` removes some walls
 * so the cells are less regular. Returns `path(dx, dy, bend)`, the walls as
 * one SVG path (shifted by dx, dy and, for wrinkles, bowed by `bend`), the
 * walls themselves, and the cell centres, each with its distance from the
 * middle (0 middle, 1 rim).
 */
function surfaceNet(cx, cy, rx, ry, { cell = 0.2, jitter = 0.25, drop = 0, wrap = 1.25, rotate = 0, reach = 1.12, seed = 'net' } = {}) {
  const w = cell;
  const s = w / Math.sqrt(3);
  const h = 1.5 * s;
  const cos = Math.cos((rotate * Math.PI) / 180);
  const sin = Math.sin((rotate * Math.PI) / 180);
  const norm = Math.sin(wrap);
  const project = (u, v) => {
    const ru = u * cos - v * sin;
    const rv = u * sin + v * cos;
    const dist = Math.hypot(ru, rv);
    const f = dist < 1e-9 ? wrap / norm : Math.sin(Math.min(dist * wrap, Math.PI / 2)) / norm / dist;
    return { x: cx + ru * f * rx, y: cy + rv * f * ry, dist };
  };
  const vertices = new Map();
  const vertex = (x, y) => {
    const key = `${Math.round(x / (w / 2))},${Math.round(y / (s / 2))}`;
    let v = vertices.get(key);
    if (!v) {
      const r = random(`${seed}:${key}`);
      v = { key, ...project(x + (r() * 2 - 1) * jitter * s, y + (r() * 2 - 1) * jitter * s) };
      vertices.set(key, v);
    }
    return v;
  };
  const walls = new Map();
  const centres = [];
  const rows = Math.ceil(reach / h) + 1;
  const cols = Math.ceil(reach / w) + 1;
  for (let r = -rows; r <= rows; r++) {
    for (let c = -cols; c <= cols; c++) {
      const x0 = (c + (r & 1 ? 0.5 : 0)) * w;
      const y0 = r * h;
      const centre = project(x0, y0);
      if (centre.dist < reach) centres.push(centre);
      const ring = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        ring.push(vertex(x0 + s * Math.cos(a), y0 + s * Math.sin(a)));
      }
      for (let i = 0; i < 6; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % 6];
        if (a.dist > reach || b.dist > reach) continue;
        const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
        if (!walls.has(key)) walls.set(key, [a, b]);
      }
    }
  }
  const rnd = random(`${seed}:drop`);
  const kept = [...walls.values()].filter(() => rnd() >= drop);
  // Each wall can bow a little to one side (`bend`, a fraction of its length), for wrinkles.
  const bows = kept.map(() => rnd() * 2 - 1);
  return {
    walls: kept,
    path: (dx = 0, dy = 0, bend = 0) =>
      kept
        .map(([a, b], i) => {
          if (!bend) return `M ${a.x + dx} ${a.y + dy} L ${b.x + dx} ${b.y + dy}`;
          const mx = (a.x + b.x) / 2 - (b.y - a.y) * bend * bows[i];
          const my = (a.y + b.y) / 2 + (b.x - a.x) * bend * bows[i];
          return `M ${a.x + dx} ${a.y + dy} Q ${mx + dx} ${my + dy} ${b.x + dx} ${b.y + dy}`;
        })
        .join(' '),
    centres,
  };
}

/**
 * A slender stem for the smallest fruits, drawn as an inked stroke so it
 * stays crisp where the exemplars' filled stem would be a blob: from (x, y)
 * up, leaning right by `bend` of its length, with a darker collar where it
 * meets the fruit. Widths in display pixels.
 */
function slenderStem(art, x, y, len, { widthPx = 2.2, color = '#6F8A3C', bend = 0.3 } = {}) {
  const d = `M ${x} ${y} Q ${x + len * bend * 0.1} ${y - len * 0.6} ${x + len * bend} ${y - len}`;
  const line = { double: false, roughness: 0.4, wobblePx: 0.6 };
  art.ink(d, { ...line, width: widthPx + 2.2 });
  art.ink(d, { ...line, width: widthPx, color: tint(color) });
  // Light along its upper-left side, and the collar at its foot.
  art.ink(`M ${x - art.u(0.5)} ${y - len * 0.15} Q ${x - art.u(0.5) + len * bend * 0.1} ${y - len * 0.6} ${x + len * bend - art.u(0.4)} ${y - len * 0.92}`, {
    ...line,
    width: widthPx * 0.35,
    color: tint(shade(color, 0.45)),
    opacity: 0.8,
  });
  art.ink(`M ${x - art.u(1.6)} ${y + art.u(0.2)} Q ${x} ${y + art.u(1)} ${x + art.u(1.6)} ${y + art.u(0.2)}`, { ...line, width: 1.2, color: tint(shade(color, -0.45)), opacity: 0.8 });
}

/** A cleaner ink outline for fruits only a few dozen pixels across: same weight, less wobble. */
const smallOutline = (art, d) => art.ink(d, { width: 2.4, roughness: 0.6, wobblePx: 1 });

// ---------- Poppy seed: a slate-blue kidney with a net of tiny cells ----------

// Picked so they land on slate blue-grey after the kit's vivid() lift.
const POPPY = { fill: '#727A86', shadow: '#4A5260', lit: '#939BA6', net: '#CCD1D7', pit: '#3E4552', hilum: '#2E3440', rim: '#B9C1CC' };

function kidneyPoints(cx, cy, rx, ry) {
  return [
    [0.04, -1],
    [0.6, -0.88],
    [0.94, -0.52],
    [0.9, -0.16],
    [0.66, 0.04],
    [0.86, 0.26],
    [0.95, 0.6],
    [0.62, 0.92],
    [0.02, 1],
    [-0.6, 0.88],
    [-0.94, 0.46],
    [-1, -0.04],
    [-0.92, -0.5],
    [-0.56, -0.9],
  ].map(([x, y]) => [cx + x * rx, cy + y * ry]);
}

export function poppySeed(art, geometry) {
  unzoomed(art, geometry, ({ cx, cy, L, W }) => {
    const rx = W / 2;
    const ry = L / 2;
    if (L * pxPerMm(art) < SPECK_PX) {
      // In the palm: a dark slate speck, a pixel bigger all round like an ink
      // edge, with a glint so it reads as a seed and not a hole.
      const d = ellipse(cx, cy, rx + art.u(1), ry + art.u(1));
      art.transformed(`translate(${art.u(1)} ${art.u(1.5)})`, () => art.fill(d, INK, { opacity: 0.16, roughness: 0 }));
      art.fill(d, mix(POPPY.shadow, INK, 0.3), { roughness: 0 });
      art.dots([[cx - rx * 0.4 - art.u(0.3), cy - ry * 0.4 - art.u(0.3)]], art.u(0.55), POPPY.lit, { opacity: 0.9 });
      return;
    }
    const geo = { cx, cy, rx, ry };
    const pts = kidneyPoints(cx, cy, rx, ry);
    const d = smoothClosed(pts);
    art.body(d, { fill: POPPY.fill, shadow: POPPY.shadow, lit: POPPY.lit, ...geo, outline: false });
    halfTone(art, d, POPPY.shadow, geo);
    // The seed coat is a net of tiny cells: each a shallow pit, darker in the
    // middle, between raised walls that catch the light on top and cast a
    // hairline shadow below.
    const net = surfaceNet(cx, cy, rx, ry, { cell: 0.21, jitter: 0.3, drop: 0.04, rotate: 14, seed: 'poppy-net' });
    art.clipped(d, () => {
      const pits = net.centres.filter((c) => c.dist < 1.05);
      art.dots(
        pits.filter((c) => c.dist < 0.75).map((c) => [c.x + art.u(0.4), c.y + art.u(0.4)]),
        art.u(1.3),
        POPPY.pit,
        { opacity: 0.28 },
      );
      art.dots(
        pits.filter((c) => c.dist >= 0.75).map((c) => [c.x + art.u(0.3), c.y + art.u(0.3)]),
        art.u(0.8),
        POPPY.pit,
        { opacity: 0.28 },
      );
      art.ink(net.path(art.u(0.8), art.u(0.8)), { width: 0.9, color: tint(POPPY.pit), double: false, roughness: 0.5, wobblePx: 0.5, opacity: 0.45 });
      art.ink(net.path(), { width: 1, color: tint(POPPY.net), double: false, roughness: 0.5, wobblePx: 0.5, opacity: 0.8 });
    });
    shadowOver(art, d, POPPY.shadow, { ...geo, opacity: 0.28 });
    // The hilum, a small dark scar just inside the notch of the kidney.
    art.fill(ellipse(cx + rx * 0.5, cy + ry * 0.03, rx * 0.11, ry * 0.07), POPPY.hilum, { opacity: 0.6, roughness: 0.3 });
    rimLight(art, d, pts, cx, cy, POPPY.rim, { opacity: 0.6 });
    art.ink(d, { width: 2.4 });
    art.highlight(`M ${cx - rx * 0.66} ${cy - ry * 0.05} Q ${cx - rx * 0.64} ${cy - ry * 0.5} ${cx - rx * 0.28} ${cy - ry * 0.72}`, { opacity: 0.7 });
  });
}

// ---------- Sesame seed: a flat cream teardrop with a rim ----------

const SESAME = { fill: '#F1E4C4', shadow: '#CFB78E', lit: '#FFF8E8', hatch: '#A88E62', rim: '#B0915F', grain: '#BDA273', hilum: '#7E5E36', glow: '#FFF8E6' };

/** A teardrop, pointed at the top: t = 0 is the tip, going clockwise. */
function teardropAt(cx, cy, rx, ry, m = 0.65) {
  let peak = 0;
  for (let i = 1; i < 200; i++) {
    const t = (i / 200) * Math.PI;
    peak = Math.max(peak, Math.sin(t) * Math.sin(t / 2) ** m);
  }
  return (t) => [cx + ((Math.sin(t) * Math.abs(Math.sin(t / 2)) ** m) / peak) * rx, cy - Math.cos(t) * ry];
}

function teardropPoints(cx, cy, rx, ry, n = 14) {
  const at = teardropAt(cx, cy, rx, ry);
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(at((i / n) * Math.PI * 2));
  return pts;
}

/** An open curve that starts and ends at the tip keeps the tip pointed. */
const teardropPath = (pts) => `${smoothOpen([...pts, pts[0]])} Z`;

export function sesameSeed(art, geometry) {
  unzoomed(art, geometry, ({ cx, cy, L, W }) => {
    const rx = W / 2;
    const ry = L / 2;
    if (L * pxPerMm(art) < SPECK_PX) {
      // In the palm: a cream grain with a fine ink edge.
      const d = teardropPath(teardropPoints(cx, cy, rx, ry, 16));
      art.transformed(`translate(${art.u(1)} ${art.u(1.5)})`, () => art.fill(d, INK, { opacity: 0.16, roughness: 0 }));
      art.fill(d, SESAME.fill, { roughness: 0 });
      art.ink(d, { width: 1.1, roughness: 0.2, wobblePx: 0.3, double: false });
      return;
    }
    const geo = { cx, cy, rx, ry };
    const pts = teardropPoints(cx, cy, rx, ry);
    const d = teardropPath(pts);
    // A flat seed: soft shade and light hatching, not the full shading of a ball.
    art.body(d, { fill: SESAME.fill, shadow: SESAME.shadow, lit: SESAME.lit, ...geo, outline: false, hatchShadow: false });
    halfTone(art, d, SESAME.shadow, { ...geo, opacity: 0.1 });
    art.hatch(d, SESAME.hatch, { except: ellipse(cx - rx * 0.1, cy - ry * 0.08, rx * 0.93, ry * 0.92), opacity: 0.32, angle: -50 });
    art.clipped(d, () => {
      // The coat's fine texture: a faint grain of tiny pits and a few lengthwise striations.
      const edge = teardropAt(cx, cy, rx, ry);
      const rnd = random('sesame-grain');
      const grains = [];
      for (let i = 0; i < 110; i++) {
        const [ex, ey] = edge(rnd() * Math.PI * 2);
        const s = Math.sqrt(rnd()) * 0.86;
        grains.push([cx + (ex - cx) * s, cy + (ey - cy) * s]);
      }
      art.dots(grains, art.u(0.5), SESAME.grain, { opacity: 0.22 });
      for (const s of [-0.62, -0.34, 0.32, 0.6]) {
        const line = teardropAt(cx, cy + ry * 0.02, rx * Math.abs(s), ry * 0.9);
        const seg = [];
        for (let i = 0; i <= 8; i++) {
          const [x, y] = line(0.55 + (i / 8) * 2.1);
          seg.push([cx + (x - cx) * Math.sign(s), y]);
        }
        art.ink(smoothOpen(seg), { width: 0.8, color: tint(SESAME.grain), double: false, roughness: 0.5, wobblePx: 0.8, opacity: 0.22 });
      }
      // The raphe: a faint ridge down the middle from the tip.
      art.ink(`M ${cx} ${cy - ry * 0.78} Q ${cx + rx * 0.08} ${cy} ${cx - rx * 0.02} ${cy + ry * 0.62}`, { width: 1, color: tint(SESAME.rim), double: false, roughness: 0.5, opacity: 0.4 });
    });
    // The faint rim that runs just inside the edge, open near the tip.
    const rim = teardropAt(cx + rx * 0.02, cy + ry * 0.05, rx * 0.78, ry * 0.85);
    const rimPts = [];
    for (let i = 0; i <= 12; i++) rimPts.push(rim(0.45 + (i / 12) * (Math.PI * 2 - 0.9)));
    art.ink(smoothOpen(rimPts), { width: 1.3, color: tint(SESAME.rim), double: false, roughness: 0.5, wobblePx: 1, opacity: 0.7 });
    // The hilum: a tiny dark notch just under the pointed tip.
    art.fill(ellipse(cx, cy - ry * 0.84, art.u(1.5), art.u(1)), SESAME.hilum, { opacity: 0.75, roughness: 0.3 });
    rimLight(art, d, pts, cx, cy, SESAME.glow, { opacity: 0.8 });
    art.ink(d, { width: 2.4 });
    art.highlight(`M ${cx - rx * 0.5} ${cy + ry * 0.2} Q ${cx - rx * 0.56} ${cy - ry * 0.22} ${cx - rx * 0.22} ${cy - ry * 0.58}`, { opacity: 0.9 });
  });
}

// ---------- Papaya seed: a wrinkled black seed in a clear jelly sac ----------

// The jelly greys are a touch cool, so vivid() keeps them a clean pale grey.
// The seed is pure black, which vivid() leaves alone (a near-black would be
// lifted to brown), and its ridges are plain ink lines, which it never lifts.
const PAPAYA = {
  jelly: '#CDD0D4',
  jellyShadow: '#A4A8AE',
  jellyLit: '#E8EAEC',
  jellyHatch: '#7E838A',
  jellyGlow: '#F7F9FB',
  fold: '#8E949C',
  seed: '#000000',
  seedRim: '#8A8C90',
  ridge: '#6B6866',
  groove: '#000000',
};

export function papayaSeed(art, geometry) {
  unzoomed(art, geometry, ({ cx, cy, L, W }) => {
    const rx = W / 2;
    const ry = L / 2;
    if (L * pxPerMm(art) < SPECK_PX) {
      // In the palm: a black seed in a faint, see-through halo of jelly.
      const d = ellipse(cx, cy, rx, ry);
      art.transformed(`translate(${art.u(1)} ${art.u(1.5)})`, () => art.fill(d, INK, { opacity: 0.16, roughness: 0 }));
      art.fill(d, PAPAYA.jellyShadow, { opacity: 0.5, roughness: 0 });
      art.fill(ellipse(cx + rx * 0.04, cy + ry * 0.05, rx * 0.7, ry * 0.7), PAPAYA.seed, { roughness: 0 });
      art.dots([[cx - rx * 0.22, cy - ry * 0.24]], art.u(0.6), '#FFFFFF', { opacity: 0.85 });
      return;
    }
    const geo = { cx, cy, rx, ry };
    const arilPts = ovalPoints(cx, cy, rx, ry, { points: 12, wobble: 0.04, taper: 0.08, seed: 'papaya-aril' });
    const aril = smoothClosed(arilPts);
    art.body(aril, { fill: PAPAYA.jelly, shadow: PAPAYA.jellyShadow, lit: PAPAYA.jellyLit, ...geo, outline: false, hatchShadow: false });
    halfTone(art, aril, PAPAYA.jellyShadow, { ...geo, opacity: 0.1 });
    art.hatch(aril, PAPAYA.jellyHatch, { except: ellipse(cx - rx * 0.08, cy - ry * 0.1, rx * 0.95, ry * 0.93), opacity: 0.35, angle: -50 });
    art.clipped(aril, () => {
      // Thick, clear jelly looks darker toward its edge.
      art.ink(aril, { width: 7, color: tint(PAPAYA.jellyShadow), double: false, roughness: 0.3, opacity: 0.4 });
      // The sac's thin skin lies in a few soft folds round the seed.
      for (const [a0, a1, k] of [
        [100, 160, 0.84],
        [-10, 50, 0.86],
        [190, 230, 0.82],
      ]) {
        const fold = [];
        for (let i = 0; i <= 6; i++) {
          const a = ((a0 + ((a1 - a0) * i) / 6) * Math.PI) / 180;
          fold.push([cx + rx * 0.05 + Math.cos(a) * rx * k, cy + ry * 0.06 + Math.sin(a) * ry * k]);
        }
        art.ink(smoothOpen(fold), { width: 0.9, color: tint(PAPAYA.fold), double: false, roughness: 0.6, opacity: 0.5 });
      }
    });
    // The seed inside, seen through the jelly.
    const sx = cx + rx * 0.05;
    const sy = cy + ry * 0.08;
    const sgeo = { cx: sx, cy: sy, rx: rx * 0.62, ry: ry * 0.62 };
    const seedPts = ovalPoints(sx, sy, sgeo.rx, sgeo.ry, { points: 12, wobble: 0.05, seed: 'papaya-seed' });
    const seed = smoothClosed(seedPts);
    art.fill(seed, PAPAYA.seed);
    // Its wrinkles: a coarse, broken net of bowed ridges, pale where they
    // catch the light and dotted with tiny warts.
    const ridges = surfaceNet(sx, sy, sgeo.rx, sgeo.ry, { cell: 0.36, jitter: 0.4, drop: 0.36, rotate: 20, seed: 'papaya-ridges' });
    art.clipped(seed, () => {
      art.ink(ridges.path(art.u(1), art.u(1), 0.3), { width: 1.5, color: PAPAYA.groove, double: false, roughness: 0.6, wobblePx: 1, opacity: 0.9 });
      art.ink(ridges.path(0, 0, 0.3), { width: 1.3, color: PAPAYA.ridge, double: false, roughness: 0.6, wobblePx: 1, opacity: 0.95 });
      const warts = ridges.walls.filter((_, i) => i % 3 === 0).map(([a, b]) => [(a.x + b.x) / 2 - art.u(0.3), (a.y + b.y) / 2 - art.u(0.3)]);
      art.dots(warts, art.u(0.75), '#FFFFFF', { opacity: 0.3 });
    });
    // The ridges fade into the dark side of the seed.
    halfTone(art, seed, PAPAYA.seed, { ...sgeo, opacity: 0.18 });
    shadowOver(art, seed, PAPAYA.seed, { ...sgeo, opacity: 0.45 });
    rimLight(art, seed, seedPts, sx, sy, PAPAYA.seedRim, { insetPx: 2, widthPx: 1.8, opacity: 0.6 });
    // A film of jelly over the seed.
    art.fill(seed, PAPAYA.jellyLit, { opacity: 0.12 });
    art.ink(seed, { width: 1.5, double: false, opacity: 0.8 });
    // The jelly is wet and glossy: a gleam and a bright spot, and light
    // passing through it brightens the far edge.
    rimLight(art, aril, arilPts, cx, cy, PAPAYA.jellyGlow, { opacity: 0.85 });
    art.highlight(`M ${cx - rx * 0.8} ${cy + ry * 0.1} Q ${cx - rx * 0.8} ${cy - ry * 0.56} ${cx - rx * 0.24} ${cy - ry * 0.82}`, { widthPx: 3.2, opacity: 0.95 });
    art.dots([[cx - rx * 0.02, cy - ry * 0.66]], art.u(1.5), '#FFFFFF', { opacity: 0.9 });
    art.ink(aril, { width: 2.4 });
  });
}

// ---------- Coffee cherry: a glossy red berry with a dark navel ----------

const COFFEE = {
  red: '#BE2B2F',
  shadow: '#7C1820',
  lit: '#E2594F',
  rim: '#F7907C',
  fleck: '#F6A894',
  navel: '#3A1714',
  disc: '#8A4030',
  eye: '#241010',
  green: '#8DB04A',
  greenShadow: '#5C7E2E',
  greenLit: '#B3CF72',
  greenRim: '#D6EC9C',
  stem: '#6F8A3C',
};

export function coffeeCherry(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  // An unripe green cherry tucked in behind, up and to the left.
  const ggeo = { cx: cx - rx * 0.96, cy: cy - ry * 0.46, rx: rx * 0.72, ry: ry * 0.72 };
  const greenPts = ovalPoints(ggeo.cx, ggeo.cy, ggeo.rx, ggeo.ry, { points: 12, wobble: 0.02, rotate: -28, seed: 'coffee-green' });
  const green = smoothClosed(greenPts);
  art.body(green, { fill: COFFEE.green, shadow: COFFEE.greenShadow, lit: COFFEE.greenLit, ...ggeo, hatchShadow: false, outline: false });
  halfTone(art, green, COFFEE.greenShadow, { ...ggeo, opacity: 0.1 });
  rimLight(art, green, greenPts, ggeo.cx, ggeo.cy, COFFEE.greenRim, { insetPx: 2, widthPx: 1.5, opacity: 0.55 });
  smallOutline(art, green);
  art.highlight(`M ${ggeo.cx - ggeo.rx * 0.5} ${ggeo.cy + ggeo.ry * 0.1} Q ${ggeo.cx - ggeo.rx * 0.5} ${ggeo.cy - ggeo.ry * 0.4} ${ggeo.cx - ggeo.rx * 0.1} ${ggeo.cy - ggeo.ry * 0.6}`, {
    widthPx: 2.2,
    opacity: 0.65,
  });
  // The ripe cherry.
  const geo = { cx, cy, rx, ry };
  const pts = ovalPoints(cx, cy, rx, ry, { points: 12, wobble: 0.02, taper: -0.06, seed: 'coffee' });
  const d = smoothClosed(pts);
  art.body(d, { fill: COFFEE.red, shadow: COFFEE.shadow, lit: COFFEE.lit, ...geo, outline: false });
  halfTone(art, d, COFFEE.shadow, geo);
  // Tiny pale flecks (lenticels) in the glossy skin.
  art.clipped(d, () => {
    const flecks = ballPoints(cx, cy, rx * 0.92, ry * 0.92, 18, { seed: 'coffee-flecks' }).map((p) => [p.x, p.y]);
    art.dots(flecks, art.u(0.45), COFFEE.fleck, { opacity: 0.4 });
  });
  rimLight(art, d, pts, cx, cy, COFFEE.rim, { insetPx: 2.1, widthPx: 1.6, opacity: 0.6 });
  smallOutline(art, d);
  // The navel at the bottom tip: a dark ring round a small disc, with the
  // scar of the flower's style in its middle.
  const nx = cx + rx * 0.06;
  const ny = cy + ry * 0.8;
  const nr = Math.max(rx * 0.15, art.u(2));
  art.fill(ellipse(nx, ny, nr, nr * 0.72), COFFEE.navel, { roughness: 0.2 });
  art.fill(ellipse(nx - nr * 0.08, ny - nr * 0.06, nr * 0.6, nr * 0.4), COFFEE.disc, { roughness: 0.2 });
  art.dots([[nx + nr * 0.04, ny + nr * 0.02]], nr * 0.2, COFFEE.eye);
  // Glossy skin.
  art.highlight(`M ${cx - rx * 0.62} ${cy + ry * 0.05} Q ${cx - rx * 0.6} ${cy - ry * 0.42} ${cx - rx * 0.2} ${cy - ry * 0.66}`, { widthPx: 2.8, opacity: 0.9 });
  art.dots([[cx + rx * 0.1, cy - ry * 0.52]], art.u(1.2), '#FFFFFF', { opacity: 0.85 });
  slenderStem(art, cx + rx * 0.08, cy - ry * 0.9, ry * 0.5, { widthPx: 2, color: COFFEE.stem, bend: 0.35 });
}

// ---------- Acerola cherry: bright red, round, three faint lobes ----------

const ACEROLA = { red: '#D8352C', shadow: '#981E1D', lit: '#F06A55', rim: '#FFA08A', crease: '#7A1414', creaseLit: '#F48C78', fleck: '#FFB8A4', scar: '#5A1A14', stem: '#7A8A3A' };

export function acerolaCherry(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const geo = { cx, cy, rx, ry };
  // Round, a touch flat-topped, with a soft dip where the stem sits.
  const pts = [];
  const n = 30;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const fromTop = Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2));
    const fromBottom = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
    const dip = 1 - 0.1 * Math.exp(-(fromTop ** 2) / 0.08) - 0.04 * Math.exp(-(fromBottom ** 2) / 0.06);
    // Seen from the side, the lobes swell the outline a little on each side.
    const lobes = 1 + 0.03 * Math.cos(2 * a) ** 2 - 0.015;
    pts.push([cx + Math.cos(a) * rx * lobes, cy + Math.sin(a) * ry * lobes * dip]);
  }
  const d = smoothClosed(pts);
  art.body(d, { fill: ACEROLA.red, shadow: ACEROLA.shadow, lit: ACEROLA.lit, ...geo, outline: false });
  halfTone(art, d, ACEROLA.shadow, geo);
  art.clipped(d, () => {
    // Fine pale flecks in the thin, glossy skin.
    const flecks = ballPoints(cx, cy, rx * 0.92, ry * 0.9, 20, { seed: 'acerola-flecks' }).map((p) => [p.x, p.y]);
    art.dots(flecks, art.u(0.42), ACEROLA.fleck, { opacity: 0.36 });
    // Two of the three grooves between the lobes, running from the stem to the
    // base: a dark crease, with the next lobe's edge catching the light beside it.
    for (const lon of [-52, 46]) {
      const s = Math.sin((lon * Math.PI) / 180);
      const groove = [];
      for (let lat = 74; lat >= -70; lat -= 16) {
        const c = Math.cos((lat * Math.PI) / 180);
        groove.push([cx + rx * s * c * 0.97, cy - ry * Math.sin((lat * Math.PI) / 180) * 0.88]);
      }
      art.ink(smoothOpen(groove.map(([x, y]) => [x + art.u(1.6), y])), { width: 1.3, color: tint(ACEROLA.creaseLit), double: false, roughness: 0.5, opacity: 0.5 });
      art.ink(smoothOpen(groove), { width: 1.5, color: tint(ACEROLA.crease), double: false, roughness: 0.5, opacity: 0.7 });
    }
  });
  rimLight(art, d, pts, cx, cy, ACEROLA.rim, { insetPx: 2.2, widthPx: 1.8, opacity: 0.6 });
  smallOutline(art, d);
  // The little dimple the stem sits in, and the dry scar of the flower at the base.
  art.ink(`M ${cx - rx * 0.2} ${cy - ry * 0.8} Q ${cx} ${cy - ry * 0.7} ${cx + rx * 0.22} ${cy - ry * 0.8}`, { width: 1.2, color: tint(ACEROLA.crease), double: false, roughness: 0.4, opacity: 0.55 });
  art.dots([[cx + rx * 0.04, cy + ry * 0.83]], art.u(1.1), ACEROLA.scar, { opacity: 0.75 });
  // A strong highlight: a wide gleam and a bright spot.
  art.highlight(`M ${cx - rx * 0.66} ${cy + ry * 0.08} Q ${cx - rx * 0.64} ${cy - ry * 0.42} ${cx - rx * 0.22} ${cy - ry * 0.66}`, { widthPx: 3.4, opacity: 0.95 });
  art.dots([[cx - rx * 0.02, cy - ry * 0.5]], art.u(1.6), '#FFFFFF', { opacity: 0.9 });
  slenderStem(art, cx + rx * 0.02, cy - ry * 0.84, ry * 0.5, { widthPx: 2.2, color: ACEROLA.stem, bend: 0.3 });
}

// ---------- Calamansi: a tiny round citrus, green blushing to orange ----------

const CALAMANSI = {
  green: '#86AC3E',
  yellow: '#D9B23A',
  orange: '#F09A36',
  shadow: '#BE621E',
  lit: '#E4EA8E',
  rim: '#FFD889',
  pit: '#4E4E1A',
  pitLight: '#FBF6CF',
  calyx: '#6A9A38',
  calyxDark: '#3F6A24',
  calyxLight: '#B5D67A',
  stem: '#7A6A3A',
};

export function calamansi(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const geo = { cx, cy, rx, ry };
  const pts = ovalPoints(cx, cy, rx, ry, { points: 18, wobble: 0.018, seed: 'calamansi' });
  const d = smoothClosed(pts);
  // The cast shadow and base color come from art.body; the blush goes on
  // under the light and shade, in soft steps so it fades from green through
  // yellow to orange.
  art.body(d, { fill: CALAMANSI.green, outline: false });
  art.clipped(d, () => {
    softPatch(art, cx + rx * 0.3, cy + ry * 0.45, rx * 1.15, ry * 0.95, CALAMANSI.yellow, { opacity: 0.14 });
    softPatch(art, cx + rx * 0.42, cy + ry * 0.56, rx * 0.95, ry * 0.78, CALAMANSI.orange, { opacity: 0.26 });
  });
  // A warm shadow, so the orange stays clean where it turns away from the light.
  shading(art, d, { shadow: CALAMANSI.shadow, lit: CALAMANSI.lit, ...geo });
  // The dimpled peel: tiny oil-gland pits spread evenly over the ball, each
  // catching a little light on its lower edge where it faces the sun.
  art.clipped(d, () => {
    const glands = ballPoints(cx, cy, rx, ry, 190, { seed: 'calamansi-glands', limit: 0.97 });
    art.dots(
      glands.filter((g) => Math.cos(g.a) * g.r * 0.6 + Math.sin(g.a) * g.r * 0.8 < 0.35).map((g) => [g.x + art.u(0.55), g.y + art.u(0.55)]),
      art.u(0.6),
      CALAMANSI.pitLight,
      { opacity: 0.5 },
    );
    art.dots(
      glands.map((g) => [g.x, g.y]),
      art.u(0.55),
      CALAMANSI.pit,
      { opacity: 0.32 },
    );
  });
  rimLight(art, d, pts, cx, cy, CALAMANSI.rim, { opacity: 0.6 });
  art.ink(d, { width: 2.4 });
  art.highlight(`M ${cx - rx * 0.64} ${cy - ry * 0.04} Q ${cx - rx * 0.6} ${cy - ry * 0.48} ${cx - rx * 0.24} ${cy - ry * 0.68}`);
  art.dots([[cx - rx * 0.2, cy - ry * 0.6]], art.u(1.1), '#FFFFFF', { opacity: 0.75 });
  // The star-shaped calyx at the stem end, seen a little from above: five
  // pointed sepals, each with a darker midrib, round a pale ring.
  const sx = cx + rx * 0.04;
  const sy = cy - ry * 0.82;
  const R = Math.max(rx * 0.32, art.u(7));
  const star = [];
  const tips = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + 0.2;
    const r = i % 2 === 0 ? R : R * 0.4;
    star.push([sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.5]);
    if (i % 2 === 0) tips.push([sx + Math.cos(a) * r * 0.78, sy + Math.sin(a) * r * 0.5 * 0.78]);
  }
  const calyx = smoothClosed(star, 0.3);
  art.fill(calyx, CALAMANSI.calyx, { roughness: 0.3 });
  art.fill(ellipse(sx + R * 0.15, sy + R * 0.08, R * 0.5, R * 0.18), CALAMANSI.calyxDark, { opacity: 0.35, roughness: 0.3 });
  art.ink(tips.map(([x, y]) => `M ${sx} ${sy} L ${x} ${y}`).join(' '), { width: 0.8, color: tint(CALAMANSI.calyxDark), double: false, roughness: 0.3, wobblePx: 0.4, opacity: 0.6 });
  art.ink(calyx, { width: 1.3, double: false, roughness: 0.5, wobblePx: 0.8 });
  art.ink(ellipse(sx, sy, R * 0.3, R * 0.15), { width: 0.9, color: tint(CALAMANSI.calyxLight), double: false, roughness: 0.3, wobblePx: 0.4, opacity: 0.8 });
  slenderStem(art, sx - R * 0.05, sy, R * 0.45, { widthPx: 2.2, color: CALAMANSI.stem, bend: 0.25 });
}

// ---------- Lychee: red-pink, with a skin of little pointed tubercles ----------

const LYCHEE = { red: '#D14A55', shadow: '#932936', lit: '#EE8A8C', shoulder: '#F2B27E', rim: '#FFA6A2', wall: '#7E1F35', facet: '#8A2236', catch: '#F7B2B4', tip: '#651728', stem: '#7A5A3A' };

/** Points round an oval whose edge rises into small pointed bumps. */
function bumpyOval(cx, cy, rx, ry, { bumps = 24, depth = 0.04, taper = 0, seed = 1 } = {}) {
  const base = ovalPoints(cx, cy, rx, ry, { points: bumps * 4, wobble: 0.004, taper, seed });
  return base.map(([x, y], i) => {
    const t = (i / 4) * Math.PI;
    const k = 1 + depth * (1 - Math.abs(Math.sin(t)) - 0.5);
    return [cx + (x - cx) * k, cy + (y - cy) * k];
  });
}

export function lychee(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const geo = { cx, cy, rx, ry };
  const d = smoothClosed(bumpyOval(cx, cy, rx, ry, { bumps: 26, depth: 0.045, taper: -0.1, seed: 52 }));
  art.body(d, { fill: LYCHEE.red, shadow: LYCHEE.shadow, lit: LYCHEE.lit, ...geo, outline: false });
  halfTone(art, d, LYCHEE.shadow, geo);
  // The tubercles: a loose net of little facets, each rising to a sharp
  // point. A ripe lychee pales toward peach round its shoulders.
  const net = surfaceNet(cx, cy, rx, ry, { cell: 0.2, jitter: 0.22, rotate: -8, seed: 'lychee-net' });
  art.clipped(d, () => {
    softPatch(art, cx - rx * 0.1, cy - ry * 0.78, rx * 0.8, ry * 0.32, LYCHEE.shoulder, { opacity: 0.1 });
    art.ink(net.path(), { width: 1.1, color: tint(LYCHEE.wall), double: false, roughness: 0.5, wobblePx: 0.6, opacity: 0.6 });
    const tips = net.centres.filter((c) => c.dist < 1);
    // Each tubercle: its lower-right facets in shade, a catch of light on its
    // upper left, and the dark sharp tip itself.
    art.dots(
      tips.map((c) => [c.x + art.u(1), c.y + art.u(1)]),
      art.u(1.3),
      LYCHEE.facet,
      { opacity: 0.22 },
    );
    art.dots(
      tips.map((c) => [c.x - art.u(0.6), c.y - art.u(0.6)]),
      art.u(0.8),
      LYCHEE.catch,
      { opacity: 0.65 },
    );
    art.dots(
      tips.map((c) => [c.x + art.u(0.25), c.y + art.u(0.25)]),
      art.u(0.6),
      LYCHEE.tip,
      { opacity: 0.85 },
    );
  });
  shadowOver(art, d, LYCHEE.shadow, { ...geo, opacity: 0.25 });
  // The reflected light follows the oval under the bumps, so it stays a smooth line.
  rimLight(art, d, ovalPoints(cx, cy, rx, ry, { points: 24, wobble: 0, taper: -0.1 }), cx, cy, LYCHEE.rim, { insetPx: 3, opacity: 0.6 });
  art.ink(d, { width: 2.4 });
  art.highlight(`M ${cx - rx * 0.66} ${cy - ry * 0.02} Q ${cx - rx * 0.62} ${cy - ry * 0.48} ${cx - rx * 0.26} ${cy - ry * 0.68}`, { opacity: 0.75 });
  stem(art, cx + rx * 0.02, cy - ry * 0.95, ry * 0.27, Math.max(art.u(3.5), rx * 0.12), LYCHEE.stem, 0.14);
}

// ---------- Rambutan: a red body in a coat of soft, curling hairs ----------

const RAMBUTAN = { red: '#B92F37', shadow: '#7C1C27', lit: '#DB5E57', rim: '#F48A7A', socket: '#6A1420', bump: '#DD5A5C', stem: '#6E5434' };
const HAIR = { base: '#CC3E38', mid: '#D9763A', tip: '#C4C553' };

/**
 * One soft spine from (x, y), heading `dir` (radians) and curving by `curl`
 * over its length, more toward the end so it finishes in a soft hook: red
 * for most of it, warming through orange to a thin yellow-green tip. `dark`
 * (0…1) dims it on the side away from the light.
 */
function hair(art, x, y, dir, len, curl, { width = 1.7, dark = 0 } = {}) {
  const steps = 8;
  const pts = [[x, y]];
  let a = dir;
  let px = x;
  let py = y;
  for (let i = 1; i <= steps; i++) {
    a += (curl * 2 * i) / (steps * (steps + 1));
    px += (Math.cos(a) * len) / steps;
    py += (Math.sin(a) * len) / steps;
    pts.push([px, py]);
  }
  const color = (c) => tint(shade(c, -0.3 * dark));
  const soft = { double: false, roughness: 0.35, wobblePx: 0.4 };
  // The ink edge, a little finer toward the tip.
  art.ink(smoothOpen(pts.slice(0, 6)), { ...soft, width: width + 1.3, color: INK });
  art.ink(smoothOpen(pts.slice(5)), { ...soft, width: width * 0.8 + 1.2, color: INK });
  art.ink(smoothOpen(pts.slice(0, 7)), { ...soft, width, color: color(HAIR.base) });
  art.ink(smoothOpen(pts.slice(5, 8)), { ...soft, width: width * 0.9, color: color(HAIR.mid) });
  art.ink(smoothOpen(pts.slice(6)), { ...soft, width: width * 0.78, color: color(HAIR.tip) });
}

/** How far a point on the fruit faces away from the light (0 lit … 1 dark). */
const darkness = (u, v) => Math.min(1, Math.max(0, u * 0.55 + v * 0.75));

export function rambutan(art, { cx, cy, L, W }) {
  const rx = W / 2;
  const ry = L / 2;
  const geo = { cx, cy, rx, ry };
  const pts = ovalPoints(cx, cy, rx, ry, { points: 18, wobble: 0.025, taper: 0.04, seed: 61 });
  const body = smoothClosed(pts);
  const len = Math.max(Math.min(rx, ry) * 0.5, art.u(12));
  const swirl = -0.55;
  // Hairs round the rim, behind the body: they stick out and all curve the same way.
  const rnd = random('rambutan-rim');
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + 0.12 + rnd() * 0.1;
    // Leave room for the stem at the top.
    if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.22) continue;
    const bx = cx + Math.cos(a) * rx * 0.86;
    const by = cy + Math.sin(a) * ry * 0.86;
    const out = Math.atan2(Math.sin(a) / ry, Math.cos(a) / rx);
    hair(art, bx, by, out + swirl * 0.7 + (rnd() - 0.5) * 0.3, len * (0.95 + rnd() * 0.25), 0.9 + rnd() * 0.35, {
      dark: darkness(Math.cos(a), Math.sin(a)) * 0.8,
    });
  }
  art.body(body, { fill: RAMBUTAN.red, shadow: RAMBUTAN.shadow, lit: RAMBUTAN.lit, ...geo, outline: false });
  halfTone(art, body, RAMBUTAN.shadow, geo);
  // Hairs on the face, spread evenly (a sunflower spiral): short where they
  // point at us, longer toward the rim, and curving with the rest.
  const face = [];
  const frnd = random('rambutan-face');
  const count = 46;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt((i + 0.5) / count) * 0.8;
    const a = i * 2.39996 + 0.4;
    const u = Math.cos(a) * r;
    const v = Math.sin(a) * r;
    // Keep the top clear round the stem.
    if (Math.hypot(u, v + 0.85) < 0.3) continue;
    face.push({ u, v, r, a, x: cx + u * rx + (frnd() - 0.5) * rx * 0.08, y: cy + v * ry + (frnd() - 0.5) * ry * 0.08 });
  }
  // The skin between the hairs is pebbled: each hair grows from a small
  // raised socket, with smaller bumps between.
  art.clipped(body, () => {
    const bumps = ballPoints(cx, cy, rx, ry, 70, { seed: 'rambutan-bumps' });
    art.dots(
      bumps.map((b) => [b.x, b.y]),
      art.u(0.8),
      RAMBUTAN.bump,
      { opacity: 0.4 },
    );
    art.dots(
      face.map((f) => [f.x + art.u(0.5), f.y + art.u(0.5)]),
      art.u(1.3),
      RAMBUTAN.socket,
      { opacity: 0.45 },
    );
  });
  rimLight(art, body, pts, cx, cy, RAMBUTAN.rim, { opacity: 0.55 });
  art.ink(body, { width: 2.4 });
  face.sort((p, q) => p.v - q.v);
  for (const { u, v, r, a, x, y } of face) {
    hair(art, x, y, a + swirl + (frnd() - 0.5) * 0.6, len * (0.4 + 0.55 * r), 0.95 + frnd() * 0.4, { width: 1.6, dark: darkness(u, v) * 0.7 });
  }
  art.highlight(`M ${cx - rx * 0.6} ${cy - ry * 0.02} Q ${cx - rx * 0.56} ${cy - ry * 0.44} ${cx - rx * 0.24} ${cy - ry * 0.62}`, { opacity: 0.5 });
  stem(art, cx + rx * 0.02, cy - ry * 0.95, ry * 0.18, Math.max(art.u(3.5), rx * 0.1), RAMBUTAN.stem, 0.12);
}

// ---------- Index ----------

export const DRAWINGS = {
  'poppy seed': poppySeed,
  'sesame seed': sesameSeed,
  'papaya seed': papayaSeed,
  'coffee cherry': coffeeCherry,
  'acerola cherry': acerolaCherry,
  calamansi,
  lychee,
  rambutan,
};

export const SIZES = {
  'poppy seed': { lengthCm: 0.1, widthCm: 0.08 },
  'sesame seed': { lengthCm: 0.35, widthCm: 0.2 },
  'papaya seed': { lengthCm: 0.5, widthCm: 0.45 },
  'coffee cherry': { lengthCm: 1.4, widthCm: 1.2 },
  'acerola cherry': { lengthCm: 2.0, widthCm: 1.8 },
  calamansi: { lengthCm: 3.0, widthCm: 3.0 },
  lychee: { lengthCm: 4.0, widthCm: 3.4 },
  rambutan: { lengthCm: 4.5, widthCm: 3.8 },
};
