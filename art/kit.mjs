// BabyByDay art kit: hand-drawn illustration helpers that produce SVG.
//
// Everything is drawn in millimetres at true size. `k` is how many display
// pixels one millimetre gets in the finished picture, so line widths and
// wobble given in display pixels come out the same on screen whatever the
// zoom. The look: warm brown ink with a little pencil wobble, flat color,
// pencil-hatched shadows, a soft highlight, and paper grain.

import { createRequire } from 'node:module';

// roughjs's ES module files can't be loaded by Node directly; its CommonJS bundle can.
const rough = createRequire(import.meta.url)('roughjs/bundled/rough.cjs.js');
const gen = rough.generator();

export const INK = '#3B2A20';

/** A stable seed (1…2^31-1) from any string. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 2147483646) + 1;
}

/** A deterministic random number stream in [0, 1). */
export function random(seed) {
  let s = (typeof seed === 'string' ? hashSeed(seed) : seed) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const toHex = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');

function rgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Darkens (negative amount) or lightens (positive) a #RRGGBB color. */
export function shade(hex, amount) {
  const [r, g, b] = rgb(hex);
  const f = (c) => (amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  return `#${toHex(f(r))}${toHex(f(g))}${toHex(f(b))}`;
}

/** Mixes two #RRGGBB colors: t = 0 gives a, 1 gives b. */
export function mix(a, b, t) {
  const A = rgb(a);
  const B = rgb(b);
  return `#${toHex(A[0] + (B[0] - A[0]) * t)}${toHex(A[1] + (B[1] - A[1]) * t)}${toHex(A[2] + (B[2] - A[2]) * t)}`;
}

function toHsl(hex) {
  const [r, g, b] = rgb(hex).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h, s, l) {
  if (s === 0) return `#${toHex(l * 255).repeat(3)}`;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return `#${toHex(hue(h + 1 / 3) * 255)}${toHex(hue(h) * 255)}${toHex(hue(h - 1 / 3) * 255)}`;
}

/**
 * The house palette is sunny: every fill is lifted a little toward the light
 * and made a little more saturated. Ink, black and white are left alone.
 */
export function vivid(color, lift = 0.07, saturate = 0.12) {
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return color;
  const c = color.toUpperCase();
  if (c === INK || c === '#000000' || c === '#FFFFFF') return color;
  const [h, s, l] = toHsl(color);
  // Greys stay grey: only colours that already have some colour get more of it.
  const boost = saturate * Math.min(1, s / 0.15);
  return fromHsl(h, Math.min(1, s + (1 - s) * boost), l + (1 - l) * lift);
}

const f2 = (n) => Number(n.toFixed(2));

// ---------- Shapes (all return SVG path data) ----------

export function ellipse(cx, cy, rx, ry) {
  return `M ${f2(cx + rx)} ${f2(cy)} A ${f2(rx)} ${f2(ry)} 0 1 1 ${f2(cx - rx)} ${f2(cy)} A ${f2(rx)} ${f2(ry)} 0 1 1 ${f2(cx + rx)} ${f2(cy)} Z`;
}

/** A smooth closed curve through the points (Catmull-Rom → cubic Béziers). */
export function smoothClosed(points, tension = 1) {
  const n = points.length;
  let d = `M ${f2(points[0][0])} ${f2(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += ` C ${f2(c1[0])} ${f2(c1[1])}, ${f2(c2[0])} ${f2(c2[1])}, ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return `${d} Z`;
}

/** A smooth open curve through the points. */
export function smoothOpen(points, tension = 1) {
  const n = points.length;
  let d = `M ${f2(points[0][0])} ${f2(points[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];
    const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += ` C ${f2(c1[0])} ${f2(c1[1])}, ${f2(c2[0])} ${f2(c2[1])}, ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return d;
}

/**
 * Points around an organic oval: an ellipse whose radius wobbles a little,
 * optionally narrower at the top (pear, egg) and rotated.
 *   taper: 0 = ellipse; 0.3 = clearly narrower at the top (negative: at the bottom)
 *   wobble: how lumpy, as a fraction of the radius
 */
export function ovalPoints(cx, cy, rx, ry, { points = 16, wobble = 0.03, taper = 0, rotate = 0, seed = 1 } = {}) {
  const rnd = random(seed);
  const out = [];
  const cos = Math.cos((rotate * Math.PI) / 180);
  const sin = Math.sin((rotate * Math.PI) / 180);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2 - Math.PI / 2; // start at the top
    const top = (1 - Math.sin(a)) / 2; // 1 at the top, 0 at the bottom
    const width = 1 - taper * (top - 0.5) * 2 * 0.5;
    const w = 1 + (rnd() * 2 - 1) * wobble;
    const x = Math.cos(a) * rx * width * w;
    const y = Math.sin(a) * ry * w;
    out.push([cx + x * cos - y * sin, cy + x * sin + y * cos]);
  }
  return out;
}

/** An organic closed oval path (see ovalPoints). */
export function oval(cx, cy, rx, ry, options = {}) {
  return smoothClosed(ovalPoints(cx, cy, rx, ry, options));
}

/** Rotates [x, y] about (cx, cy) by deg. */
export function rotatePoint([x, y], cx, cy, deg) {
  const a = (deg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}

// ---------- The drawing ----------

/**
 * Collects drawing operations and turns them into one SVG document.
 *
 *   const art = new Art({ k: 1.6, seed: 'mango' });
 *   art.body(oval(0, 0, 40, 55, { taper: 0.2, seed: 3 }), { fill: '#F6B73C' });
 *   art.highlight(...); art.ink(...);
 *   const svg = art.svg({ x: -60, y: -80, w: 120, h: 160, outWidth: 600 });
 */
export class Art {
  constructor({ k, seed = 'art', wobble = true, grain = true, wobblePx = 2.4, grainStrength = 0.5 }) {
    this.k = k;
    this.seed = seed;
    this.n = 0;
    this.defs = [];
    this.parts = [];
    this.wobble = wobble;
    this.grain = grain;
    /** How far the pencil wobble moves the main layer (display px), and how strong its paper grain is. */
    this.wobblePx = wobblePx;
    this.grainStrength = grainStrength;
    this.zoom = 1;
    /** Whether body() lays an offset shadow under the fruit (off when it is seen from the side). */
    this.castShadows = true;
    /** A calmer layer drawn beneath everything else: the hand, with barely any pencil wobble. */
    this.underParts = [];
    /** Fades the calm layer out toward the left edge of the picture (a fraction of its width; 0 = no fade). */
    this.underFadeLeft = 0;
  }

  /** Draws into the calm layer underneath (see underParts). */
  under(draw) {
    const before = this.parts.length;
    draw();
    this.underParts.push(...this.parts.splice(before));
    return this;
  }

  /**
   * A soft blur (standard deviation in mm) as a filter id, for airbrushed
   * shading. Pass wide = true for shapes that run far off the page (the
   * forearm): their blur is worked out over the picture, not the whole shape.
   */
  blur(std, wide = false) {
    // Tiny things (a blastocyst under the magnifier) need tiny blurs, so keep two significant digits.
    const size = std < 0.25 ? Math.max(0.0005, Number(std.toPrecision(2))) : Math.round(std * 4) / 4;
    const key = `${size}${wide ? 'w' : ''}`;
    this.blurs ??= new Map();
    if (!this.blurs.has(key)) this.blurs.set(key, { id: this.id('blur'), size, wide });
    return this.blurs.get(key).id;
  }

  /** Display pixels → millimetres (at the current zoom). */
  u(px) {
    return px / (this.k * this.zoom);
  }

  /**
   * Draws an enlarged copy: everything inside `draw` is scaled by `z` around
   * (cx, cy), with line widths kept the same on screen.
   */
  zoomed(z, cx, cy, draw) {
    const before = this.parts.length;
    this.zoom *= z;
    draw();
    this.zoom /= z;
    const inner = this.parts.splice(before);
    this.parts.push(`<g transform="translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})">${inner.join('')}</g>`);
    return this;
  }

  id(tag) {
    this.n += 1;
    return `${tag}${this.n}`;
  }

  nextSeed(tag = '') {
    this.n += 1;
    return hashSeed(`${this.seed}:${tag}:${this.n}`);
  }

  raw(markup) {
    this.parts.push(markup);
    return this;
  }

  rough(d, options) {
    const drawable = gen.path(d, {
      roughness: 1,
      bowing: 0.7,
      maxRandomnessOffset: this.u(1.6),
      preserveVertices: true,
      ...options,
      seed: options.seed ?? this.nextSeed('r'),
    });
    return gen.toPaths(drawable);
  }

  /** A flat color fill with a slightly hand-cut edge. */
  fill(d, color, { opacity = 1, roughness = 0.5 } = {}) {
    const paths = this.rough(d, { fill: vivid(color), fillStyle: 'solid', stroke: 'none', roughness, disableMultiStroke: true });
    for (const p of paths) {
      if (p.fill && p.fill !== 'none') this.parts.push(`<path d="${p.d}" fill="${p.fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}/>`);
    }
    return this;
  }

  /** A sketchy ink line (closed or open path). Width in display pixels. */
  ink(d, { width = 2.2, color = INK, roughness = 1, double = true, opacity = 1, wobblePx = 1.6 } = {}) {
    const paths = this.rough(d, {
      stroke: color,
      strokeWidth: this.u(width),
      roughness,
      disableMultiStroke: !double,
      maxRandomnessOffset: this.u(wobblePx),
    });
    for (const p of paths) {
      if (p.stroke && p.stroke !== 'none') {
        this.parts.push(
          `<path d="${p.d}" fill="none" stroke="${p.stroke}" stroke-width="${f2(this.u(width) * (double ? 0.8 : 1))}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` stroke-opacity="${opacity}"` : ''}/>`,
        );
      }
    }
    return this;
  }

  /**
   * Pencil hatching inside `region` (optionally minus `except`, e.g. the lit
   * part of a fruit, which leaves a shadow crescent hatched).
   */
  hatch(region, color, { angle = -40, gapPx = 4.2, widthPx = 1.2, opacity = 0.85, except = null, clip = null } = {}) {
    const lines = this.rough(region, {
      fill: vivid(color, 0.04, 0.08),
      fillStyle: 'hachure',
      hachureAngle: angle,
      hachureGap: this.u(gapPx),
      fillWeight: this.u(widthPx),
      stroke: 'none',
      roughness: 1.2,
      disableMultiStroke: false,
    });
    let mask = '';
    if (except || clip) {
      const id = this.id('m');
      this.defs.push(
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="-10000" y="-10000" width="20000" height="20000"><path d="${clip ?? region}" fill="#fff"/>${except ? `<path d="${except}" fill="#000"/>` : ''}</mask>`,
      );
      mask = ` mask="url(#${id})"`;
    }
    this.parts.push(
      `<g${mask} opacity="${opacity}">${lines
        .filter((p) => p.stroke && p.stroke !== 'none')
        .map((p) => `<path d="${p.d}" fill="none" stroke="${p.stroke}" stroke-width="${f2(this.u(widthPx))}" stroke-linecap="round"/>`)
        .join('')}</g>`,
    );
    return this;
  }

  /** A soft, solid shadow area inside `clip` (a lit shape cut out of it). */
  shadowFill(clip, color, { except = null, opacity = 1 } = {}) {
    const id = this.id('m');
    this.defs.push(
      `<mask id="${id}" maskUnits="userSpaceOnUse" x="-10000" y="-10000" width="20000" height="20000"><path d="${clip}" fill="#fff"/>${except ? `<path d="${except}" fill="#000"/>` : ''}</mask>`,
    );
    this.parts.push(`<g mask="url(#${id})" opacity="${opacity}"><path d="${clip}" fill="${vivid(color)}"/></g>`);
    return this;
  }

  /** A soft white gleam (an open path). */
  highlight(d, { widthPx = 3, color = '#FFFFFF', opacity = 0.8 } = {}) {
    return this.ink(d, { width: widthPx, color, opacity, double: false, roughness: 0.6, wobblePx: 0.8 });
  }

  /** Small filled dots, e.g. seeds, lenticels, freckles. Radius in mm. */
  dots(points, r, color, { opacity = 1 } = {}) {
    this.parts.push(
      `<g fill="${vivid(color)}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}>${points.map(([x, y]) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}"/>`).join('')}</g>`,
    );
    return this;
  }

  /**
   * A fruit body in one go: base color, a lit area, a pencil-hatched shadow
   * on the side away from the light (up and to the left), and an ink outline.
   */
  body(d, { fill, shadow = shade(fill, -0.22), lit = shade(fill, 0.18), cx, cy, rx, ry, outline = true, hatchShadow = true, inkWidth = 2.4, castShadow = true }) {
    // The fruit's own shadow falling on the hand, down and to the right.
    if (castShadow && this.castShadows) this.transformed(`translate(${f2(this.u(4))} ${f2(this.u(6))})`, () => this.fill(d, '#3B2A20', { opacity: 0.16 }));
    this.fill(d, fill);
    if (cx !== undefined) {
      // Light from the upper left: the lit oval sits up-left, the shadow is the rest of the right/bottom.
      const litD = ellipse(cx - rx * 0.2, cy - ry * 0.22, rx * 0.86, ry * 0.84);
      this.shadowFill(d, shadow, { except: litD, opacity: 0.45 });
      if (hatchShadow) this.hatch(d, shade(shadow, -0.2), { except: ellipse(cx - rx * 0.08, cy - ry * 0.1, rx * 0.95, ry * 0.93), opacity: 0.4, angle: -50 });
      // The lit patch stays inside the fruit, whatever its shape.
      this.clipped(d, () => this.fill(ellipse(cx - rx * 0.32, cy - ry * 0.34, rx * 0.42, ry * 0.36), lit, { opacity: 0.65 }));
    }
    if (outline) this.ink(d, { width: inkWidth });
    return this;
  }

  /** Draws into a clip region: everything added inside `draw` is clipped to `clip`. */
  clipped(clip, draw) {
    const id = this.id('c');
    this.defs.push(`<clipPath id="${id}"><path d="${clip}"/></clipPath>`);
    const before = this.parts.length;
    draw();
    const inner = this.parts.splice(before);
    this.parts.push(`<g clip-path="url(#${id})">${inner.join('')}</g>`);
    return this;
  }

  /** Applies an SVG transform to everything drawn inside `draw`. */
  transformed(transform, draw) {
    const before = this.parts.length;
    draw();
    const inner = this.parts.splice(before);
    this.parts.push(`<g transform="${transform}">${inner.join('')}</g>`);
    return this;
  }

  /** The finished SVG document for the view box (mm), outWidth pixels wide. */
  svg({ x, y, w, h, outWidth }) {
    const k = this.k;
    const filters = [];
    // Fine paper grain, only where something is drawn (softer on the calm layer underneath).
    const grainFilter = (id, strength) =>
      `<filter id="${id}" x="${x}" y="${y}" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${f2(k * 0.45)}" numOctaves="2" seed="11" result="noise"/>` +
      `<feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.23  0 0 0 0 0.16  0 0 0 0 0.12  ${strength} 0 0 0 ${f2(-strength * 0.62)}" result="specks"/>` +
      `<feComposite in="specks" in2="SourceAlpha" operator="in" result="inside"/>` +
      `<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="inside"/></feMerge></filter>`;
    // A slow, gentle warp, like a line drawn by hand on slightly bumpy paper. The calm
    // layer underneath gets only a whisper of it.
    const warp = (id, px) =>
      `<filter id="${id}" x="${x}" y="${y}" width="${w}" height="${h}" filterUnits="userSpaceOnUse">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${f2(k / 38)}" numOctaves="2" seed="5" result="warp"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="warp" scale="${f2(px / k)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    for (const { id, size, wide } of (this.blurs ?? new Map()).values()) {
      const region = wide
        ? `filterUnits="userSpaceOnUse" x="${f2(x - 24)}" y="${f2(y - 24)}" width="${f2(w + 48)}" height="${f2(h + 48)}"`
        : 'x="-60%" y="-60%" width="220%" height="220%"';
      filters.push(`<filter id="${id}" ${region}><feGaussianBlur stdDeviation="${size}"/></filter>`);
    }
    let under = this.underParts.join('');
    let over = this.parts.join('');
    if (this.wobble) {
      filters.push(warp('wobble', this.wobblePx));
      if (over) over = `<g filter="url(#wobble)">${over}</g>`;
      if (under) {
        filters.push(warp('calm', 0.9));
        under = `<g filter="url(#calm)">${under}</g>`;
      }
    }
    if (under && this.underFadeLeft > 0) {
      // The forearm dissolves into the paper instead of stopping at the picture's edge.
      filters.push(
        `<linearGradient id="fadeLeft" gradientUnits="userSpaceOnUse" x1="${f2(x)}" y1="0" x2="${f2(x + w * this.underFadeLeft)}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
          `<mask id="fadeLeftMask" maskUnits="userSpaceOnUse" x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}"><rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" fill="url(#fadeLeft)"/></mask>`,
      );
      under = `<g mask="url(#fadeLeftMask)">${under}</g>`;
    }
    if (this.grain) {
      if (over) {
        filters.push(grainFilter('grain', this.grainStrength));
        over = `<g filter="url(#grain)">${over}</g>`;
      }
      if (under) {
        filters.push(grainFilter('grainSoft', 0.3));
        under = `<g filter="url(#grainSoft)">${under}</g>`;
      }
    }
    const outHeight = Math.round((outWidth * h) / w);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${outWidth}" height="${outHeight}" viewBox="${f2(x)} ${f2(y)} ${f2(w)} ${f2(h)}">` +
      `<defs>${filters.join('')}${this.defs.join('')}</defs>${under}${over}</svg>`
    );
  }
}
