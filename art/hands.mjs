// The hand that holds each week's fruit (or baby), at true size.
//
// A slender woman's right hand held out palm up and seen from the side,
// painted with Grok Build (art/grok/README.md) in four skin tones that share
// one outline. art/grok/prepare.py measured it: wrist crease to middle
// fingertip is 181 mm, the average woman's (US Army ANSUR II, 2012), and the
// resting point is the cup of the palm, which is (0, 0) on the page.

import { ASSETS, placed } from './assets.mjs';

const H = ASSETS.hand;
const k = H.pxPerMm;

/** The skin tones the hand comes in (the same keys as the app's setting). */
export const TONES = Object.keys(H.tones);

/** The hand's own bounds on the page (mm), relative to the resting point; the forearm runs off to the left. */
export function handBounds() {
  return {
    minX: (H.wrist - H.rest[0]) / k,
    maxX: (H.tip - H.rest[0]) / k,
    minY: (H.top - H.rest[1]) / k,
    maxY: (H.bottom - H.rest[1]) / k,
  };
}

/** Draws the hand into `art`'s calm layer (under whatever it holds); the forearm fades into the paper. */
export function drawHand(art, { tone = 'medium' } = {}) {
  art.under(() => art.raw(placed(H.tones[tone] ?? H.tones.medium, H, H.rest[0], H.rest[1], 0, 0)));
  art.underFadeLeft = 0.16;
}

/** A mask of the hand's silhouette (for shadows that fall on it), returning its id. */
export function handMask(art) {
  const id = art.id('palm');
  art.defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="4000" height="4000">${placed('hand/silhouette.png', H, H.rest[0], H.rest[1], 0, 0)}</mask>`);
  return id;
}
