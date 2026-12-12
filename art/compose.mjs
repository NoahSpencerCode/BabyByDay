// How each week's picture is framed: which hands, how far zoomed out, and
// where the fruit rests. Every picture shares one card shape (15:16), and
// within a framing the hands and fruit share one true-to-life scale.

import { Art, ellipse, INK } from './kit.mjs';
import { drawHands, handBounds } from './hands.mjs';

/** The card the picture is shown in, in display pixels (rendered at OUT_SCALE×). */
export const CARD = { w: 300, h: 320 };
export const OUT_SCALE = 2.5;

/** Framings, smallest first. A fruit uses the first one it fits (sizes in mm). */
export const FRAMINGS = {
  one: { mode: 'one', maxL: 95, maxW: 92 },
  near: { mode: 'two', maxL: 200, maxW: 230 },
  far: { mode: 'two', maxL: 290, maxW: 300 },
  farthest: { mode: 'two', maxL: 400, maxW: 400 },
};

/** Fruits smaller than this (mm) also get a magnifying glass. */
export const TINY_MM = 8;
const MAGNIFIER = { dx: 74, dy: -80, r: 30 };

export function framingFor(lengthMm, widthMm) {
  for (const [name, f] of Object.entries(FRAMINGS)) {
    if (lengthMm <= f.maxL && widthMm <= f.maxW) return name;
  }
  return 'farthest';
}

/** The view box (mm) and scale (display px per mm) for a framing. The fruit rests at (0, 0). */
export function canvasFor(name) {
  const f = FRAMINGS[name];
  const hands = handBounds(f.mode);
  const pad = 10;
  let minX = Math.min(hands.minX, -f.maxW / 2) - pad;
  let maxX = Math.max(hands.maxX, f.maxW / 2) + pad;
  let minY = Math.min(hands.minY, -f.maxL / 2) - pad;
  // Show down to just past the wrists; the forearms run off the bottom.
  let maxY = Math.max(Math.min(hands.maxY, f.mode === 'one' ? 78 : 92), f.maxL / 2) + pad;
  if (f.mode === 'one') {
    minY = Math.min(minY, MAGNIFIER.dy - MAGNIFIER.r - pad);
    maxX = Math.max(maxX, MAGNIFIER.dx + MAGNIFIER.r + pad);
  }
  // Grow to the card's shape, keeping the content centred.
  let w = maxX - minX;
  let h = maxY - minY;
  const aspect = CARD.w / CARD.h;
  if (w / h < aspect) {
    const extra = h * aspect - w;
    minX -= extra / 2;
    maxX += extra / 2;
    w = maxX - minX;
  } else {
    const extra = w / aspect - h;
    minY -= extra / 2;
    maxY += extra / 2;
    h = maxY - minY;
  }
  return { x: minX, y: minY, w, h, k: CARD.w / w, mode: f.mode };
}

/** The hands alone, for one framing and skin tone. */
export function handsSVG(framing, tone) {
  const c = canvasFor(framing);
  const art = new Art({ k: c.k, seed: `hands-${framing}-${tone}` });
  drawHands(art, c.mode, { tone });
  return art.svg({ x: c.x, y: c.y, w: c.w, h: c.h, outWidth: CARD.w * OUT_SCALE });
}

/**
 * Draws a fruit resting at (0, 0): a soft contact shadow, then the fruit's own
 * drawing, then (for tiny ones) a magnifying glass with an enlarged copy.
 */
export function drawFruitScene(art, fruit, draw) {
  const L = fruit.lengthCm * 10;
  const W = fruit.widthCm * 10;
  draw(art, { cx: 0, cy: 0, L, W, fruit, scale: 1 });
  if (L < TINY_MM) {
    const { dx, dy, r } = MAGNIFIER;
    const zoom = Math.max(4, Math.round(30 / L / 5) * 5);
    art.ink(`M ${art.u(4)} ${-art.u(4)} L ${dx - r * 0.72} ${dy + r * 0.72}`, { width: 1.4, double: false, opacity: 0.8 });
    art.fill(ellipse(dx, dy, r, r), '#FFFAF0');
    art.clipped(ellipse(dx, dy, r - art.u(1), r - art.u(1)), () => {
      art.zoomed(zoom, dx, dy, () => draw(art, { cx: dx, cy: dy, L, W, fruit, scale: zoom }));
    });
    art.ink(ellipse(dx, dy, r, r), { width: 2.6 });
    art.ink(`M ${dx + r * 0.72} ${dy + r * 0.72} L ${dx + r * 1.05} ${dy + r * 1.05}`, { width: 5, double: false });
    // The zoom label on a little paper tag, clear of the lens and its handle.
    const label = `×${zoom}`;
    const tagW = art.u(12 + label.length * 7.5);
    const tagH = art.u(18);
    const tx = dx - r * 0.42;
    const ty = dy + r + art.u(16);
    art.fill(`M ${tx - tagW / 2} ${ty - tagH / 2} h ${tagW} v ${tagH} h ${-tagW} Z`, '#FFFAF0');
    art.ink(`M ${tx - tagW / 2} ${ty - tagH / 2} h ${tagW} v ${tagH} h ${-tagW} Z`, { width: 1.3, double: false, opacity: 0.8 });
    art.raw(
      `<text x="${tx}" y="${ty + art.u(4.6)}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="${art.u(13)}" fill="${INK}">${label}</text>`,
    );
  }
}

/** The fruit layer for a week, on its framing's canvas. */
export function fruitSVG(framing, fruit, draw, { withHands = null, outWidth = CARD.w * OUT_SCALE } = {}) {
  const c = canvasFor(framing);
  const art = new Art({ k: c.k, seed: `fruit-${fruit.name}` });
  if (withHands) drawHands(art, c.mode, { tone: withHands });
  drawFruitScene(art, fruit, draw);
  return art.svg({ x: c.x, y: c.y, w: c.w, h: c.h, outWidth });
}
