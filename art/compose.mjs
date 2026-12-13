// How each week's picture is framed. One hand, held out palm-up and seen from
// the side, with the week's fruit (or baby) resting in the palm. Hand and
// subject always share one true-to-life scale; bigger subjects simply get a
// wider view. Everything is in millimetres, with the resting point (the cup of
// the palm) at (0, 0). The pictures are painted (art/generated, see
// art/grok/README.md); this file places them.

import { ASSETS, placed } from './assets.mjs';
import { drawHand, handBounds, handMask } from './hands.mjs';
import { Art, INK, ellipse } from './kit.mjs';

/** The card the picture is shown in, in display pixels (rendered at OUT_SCALE×). */
export const CARD = { w: 320, h: 256 };
export const OUT_SCALE = 2.5;

/**
 * Framings, closest first: how many millimetres the picture is across, and
 * where its middle is. A subject uses the first one it fits.
 */
export const FRAMINGS = {
  close: { width: 236, centerX: null },
  far: { width: 384, centerX: -30 },
  // The same width, moved along the forearm: for a baby lying with its head in the palm.
  arm: { width: 384, centerX: -100 },
  farthest: { width: 480, centerX: -58 },
};

/** Things smaller than this (mm) also get a magnifying glass. */
export const TINY_MM = 8;
/** How far a subject settles into the cupped palm (mm). */
const SINK = 2.5;
const MAGNIFIER = { dx: 22, dy: -84, r: 33 };
const PAD = 7;
/** Below this many display pixels, a subject is drawn as a dot the eye can find. */
const DOT_PX = 3;

/** Big things sit back from the cup toward the heel of the hand, so they look balanced on it. */
const restX = (w) => -Math.min(35, Math.max(0, (w - 50) * 0.25));

/** The box a picture fills (mm) when its resting point is at (cx, SINK). */
function boxOf(asset, cx) {
  const k = asset.pxPerMm;
  const left = cx - asset.anchor[0] / k;
  const top = SINK - asset.anchor[1] / k;
  const w = asset.size[0] / k;
  const h = asset.size[1] / k;
  return { left, right: left + w, top, w, h };
}

export const fruitAsset = (name) => ASSETS.fruit[name] ?? null;
export const babyAsset = (week) => ASSETS.baby[String(week)] ?? null;

/** How a fruit rests in the palm, and the box it fills. */
export function fruitLayout(fruit) {
  const asset = fruitAsset(fruit.name);
  const L = fruit.lengthCm * 10;
  const across = asset.pose === 'lying' || asset.pose === 'wide' ? L : fruit.widthCm * 10;
  const cx = asset.pose === 'tiny' ? 0 : restX(across);
  return { asset, size: L, cx, footprint: across * 0.75, ...boxOf(asset, cx) };
}

/** The view box (mm) and scale (display px per mm) for a framing. The hand sits along the bottom. */
export function canvasFor(name) {
  const f = FRAMINGS[name];
  const hand = handBounds();
  const w = f.width;
  const h = (w * CARD.h) / CARD.w;
  const x = f.centerX === null ? hand.maxX + 12 - w : f.centerX - w / 2;
  const y = hand.maxY + 13 - h;
  return { x, y, w, h, k: CARD.w / w };
}

/** The closest framing whose picture holds the whole subject. */
export function framingFor(layout) {
  for (const name of Object.keys(FRAMINGS)) {
    const c = canvasFor(name);
    if (layout.left >= c.x + PAD && layout.right <= c.x + c.w - PAD && layout.top >= c.y + PAD) return name;
  }
  return 'farthest';
}

/** Painted pictures need no pencil wobble or paper grain. */
const canvasArt = (c, seed) => new Art({ k: c.k, seed, wobble: false, grain: false });

/** The hand alone, for one framing and skin tone. */
export function handsSVG(framing, tone) {
  const c = canvasFor(framing);
  const art = canvasArt(c, `hand-${framing}-${tone}`);
  drawHand(art, { tone });
  return art.svg({ x: c.x, y: c.y, w: c.w, h: c.h, outWidth: CARD.w * OUT_SCALE });
}

/** The soft shadow a subject leaves where it touches the palm (kept on the hand). */
function contactShadow(art, cx, footprint) {
  const rx = Math.max(art.u(4), Math.min(footprint * 0.42, 46));
  const ry = rx * 0.32;
  art.raw(
    `<g mask="url(#${handMask(art)})"><ellipse cx="${cx + rx * 0.1}" cy="${SINK * 0.6 + ry * 0.2}" rx="${rx}" ry="${ry}" fill="#5A3523" opacity="0.26" filter="url(#${art.blur(Math.max(0.6, rx * 0.16))})"/></g>`,
  );
}

/** A picture resting at (cx, SINK), or a dot if it would be too small to see. */
function rest(art, asset, cx, extra = '') {
  const k = asset.pxPerMm;
  const wide = Math.max(...asset.size) / k;
  if (wide / art.u(1) < DOT_PX) {
    const r = art.u(DOT_PX / 2);
    art.fill(ellipse(cx, SINK - r * 1.4, r, r), asset.color);
    return;
  }
  art.raw(placed(asset.file, asset, asset.anchor[0], asset.anchor[1], cx, SINK, extra));
}

/** A picture centred on (x, y) at true size (inside the magnifying glass, which then enlarges it). */
function centred(art, asset, x, y, extra = '') {
  art.raw(placed(asset.file, asset, asset.size[0] / 2, asset.size[1] / 2, x, y, extra));
}

/**
 * A magnifying glass over a small subject, with an enlarged copy and its zoom
 * on a paper tag. `from` is where the pointer line starts (by default, just
 * above the resting point, for specks).
 */
function magnifier(art, sizeMm, drawAt, { r = MAGNIFIER.r, zoom = Math.max(4, Math.round(30 / sizeMm / 5) * 5), from = null } = {}) {
  const { dx, dy } = MAGNIFIER;
  const start = from ?? [art.u(3), -art.u(4)];
  art.ink(`M ${start[0]} ${start[1]} L ${dx - r * 0.66} ${dy + r * 0.76}`, { width: 1.4, double: false, opacity: 0.8 });
  art.fill(ellipse(dx, dy, r, r), '#FFFEFA');
  art.clipped(ellipse(dx, dy, r - art.u(1), r - art.u(1)), () => {
    art.zoomed(zoom, dx, dy, () => drawAt(dx, dy, zoom));
  });
  art.ink(ellipse(dx, dy, r, r), { width: 2.6 });
  art.ink(`M ${dx + r * 0.72} ${dy + r * 0.72} L ${dx + r * 1.06} ${dy + r * 1.06}`, { width: 5, double: false });
  const label = `×${zoom}`;
  const tagW = art.u(12 + label.length * 7.5);
  const tagH = art.u(18);
  const tx = dx - r * 0.42;
  const ty = dy + r + art.u(16);
  const tag = `M ${tx - tagW / 2} ${ty - tagH / 2} h ${tagW} v ${tagH} h ${-tagW} Z`;
  art.fill(tag, '#FFFEFA');
  art.ink(tag, { width: 1.3, double: false, opacity: 0.8 });
  art.raw(
    `<text x="${tx}" y="${ty + art.u(4.6)}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="${art.u(13)}" fill="${INK}">${label}</text>`,
  );
}

/** Draws a fruit resting in the palm; tiny ones also get a magnifying glass. */
export function drawFruitScene(art, layout) {
  const { asset, cx, size } = layout;
  contactShadow(art, cx, layout.footprint);
  rest(art, asset, cx);
  if (size < TINY_MM) magnifier(art, size, (x, y) => centred(art, asset, x, y));
}

/** A fruit's layer for a week, on its framing's canvas (optionally with the hand, for previews). */
export function fruitSVG(framing, fruit, { layout = fruitLayout(fruit), withHands = null, outWidth = CARD.w * OUT_SCALE } = {}) {
  const c = canvasFor(framing);
  const art = canvasArt(c, `fruit-${fruit.name}`);
  if (withHands) drawHand(art, { tone: withHands });
  drawFruitScene(art, layout);
  return art.svg({ x: c.x, y: c.y, w: c.w, h: c.h, outWidth });
}

// ---------- the baby ----------

/** How far a big baby's head may reach past the fingertips (mm), cradled in the palm. */
const HEAD_PAST_FINGERS = 12;
/**
 * Babies smaller than this (mm) are also shown enlarged in a magnifying glass:
 * the whole embryonic period (weeks 3–10), whose anatomy is too fine to see at
 * true size.
 */
const BABY_LENS_BELOW = 40;
const BABY_LENS_R = 38;
const ZOOMS = [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 250, 300, 400, 500];
/** The largest tidy zoom at which a subject this size still sits comfortably inside the lens. */
export const babyZoom = (size) => ZOOMS.findLast((z) => size * z <= BABY_LENS_R * 2 * 0.68) ?? ZOOMS[0];

/**
 * Where the baby rests: lying on its back with its head toward the fingers.
 * Small ones rest in the palm; big ones have their head in the palm and lie
 * along the forearm, the way a newborn is held.
 */
export function babyLayout(week) {
  const asset = babyAsset(week);
  const w = asset.size[0] / asset.pxPerMm;
  const h = asset.size[1] / asset.pxPerMm;
  let cx = restX(w);
  const right = boxOf(asset, cx).right;
  const limit = handBounds().maxX + HEAD_PAST_FINGERS;
  if (right > limit) cx -= right - limit;
  return { asset, size: Math.max(w, h), cx, footprint: Math.min(w, 150) * 0.7, ...boxOf(asset, cx) };
}

/** Week by week, how far the baby's skin has taken on the family's tone (none at 12 weeks, all by 28). */
export const TONED_FROM = 13;
const toneStrength = (week) => Math.max(0, Math.min(1, (week - 12) / 16));

/**
 * The painted babies have light, rosy skin. Other tones map its shade, base and
 * light colours (sampled from the paintings) onto that tone's, channel by
 * channel, so every tone is the very same drawing.
 */
const PAINTED = { shade: [188, 141, 118], base: [240, 188, 164], light: [248, 206, 183] };
const TONE_TARGET = {
  light: { shade: [207, 160, 143], base: [249, 206, 190], light: [253, 224, 212] },
  tan: { shade: [163, 110, 82], base: [221, 166, 132], light: [236, 191, 160] },
  deep: { shade: [118, 76, 55], base: [176, 122, 92], light: [202, 151, 119] },
};

function toneFilter(art, tone, week) {
  const target = TONE_TARGET[tone];
  const t = toneStrength(week);
  if (!target || t <= 0) return '';
  const id = art.id('tone');
  const table = (c) => {
    const xs = [0, PAINTED.shade[c], PAINTED.base[c], PAINTED.light[c], 255];
    const ys = [0, target.shade[c], target.base[c], target.light[c], Math.min(255, target.light[c] + 255 - PAINTED.light[c])];
    return Array.from({ length: 33 }, (_, i) => {
      const x = (i / 32) * 255;
      const j = Math.max(0, xs.findIndex((v, n) => n > 0 && x <= v) - 1);
      const f = ys[j] + ((ys[j + 1] - ys[j]) * (x - xs[j])) / (xs[j + 1] - xs[j]);
      return ((x + t * (f - x)) / 255).toFixed(4);
    }).join(' ');
  };
  art.defs.push(
    `<filter id="${id}" color-interpolation-filters="sRGB"><feComponentTransfer>` +
      `<feFuncR type="table" tableValues="${table(0)}"/><feFuncG type="table" tableValues="${table(1)}"/><feFuncB type="table" tableValues="${table(2)}"/>` +
      `</feComponentTransfer></filter>`,
  );
  return ` filter="url(#${id})"`;
}

/** Draws the baby resting in the hand; small ones also get a magnifying glass. */
export function drawBabyScene(art, layout, { week, tone = 'medium' }) {
  const { asset, cx, size } = layout;
  const skin = toneFilter(art, tone, week);
  contactShadow(art, Math.max(cx, -10), layout.footprint);
  rest(art, asset, cx, skin);
  if (size < BABY_LENS_BELOW) {
    // Specks are pointed at from just above; bigger embryos from their top edge.
    const from = size < TINY_MM ? null : [cx + layout.w * 0.12, layout.top - art.u(4)];
    magnifier(art, size, (x, y) => centred(art, asset, x, y, skin), { r: BABY_LENS_R, zoom: babyZoom(size), from });
  }
}

/** A baby layer for a week and skin tone, on its framing's canvas (optionally with the hand, for previews). */
export function babySVG(framing, week, { tone = 'medium', layout = babyLayout(week), withHands = null, outWidth = CARD.w * OUT_SCALE } = {}) {
  const c = canvasFor(framing);
  const art = canvasArt(c, `baby-${week}`);
  if (withHands) drawHand(art, { tone: withHands });
  drawBabyScene(art, layout, { week, tone });
  return art.svg({ x: c.x, y: c.y, w: c.w, h: c.h, outWidth });
}
