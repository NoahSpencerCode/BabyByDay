// Which drawing each fruit uses, by the fruit's name in content/sizes/weeks.json.

import { ellipse, oval, shade } from '../kit.mjs';
import { banana, dragonFruit, durian, passionFruit, pineapple, starfruit } from './exemplars.mjs';
import * as large from './large.mjs';
import * as medium from './medium.mjs';
import * as melons from './melons.mjs';
import * as small from './small.mjs';
import * as xlarge from './xlarge.mjs';

export const DRAWINGS = {
  'passion fruit': passionFruit,
  starfruit,
  'dragon fruit': dragonFruit,
  banana,
  pineapple,
  durian,
  ...small.DRAWINGS,
  ...medium.DRAWINGS,
  ...large.DRAWINGS,
  ...xlarge.DRAWINGS,
  ...melons.DRAWINGS,
};

/** Sizes to preview drawings at before the weekly table settles (cm). */
export const PREVIEW_SIZES = {
  'passion fruit': { lengthCm: 5.5, widthCm: 5.2 },
  starfruit: { lengthCm: 10, widthCm: 6 },
  'dragon fruit': { lengthCm: 12, widthCm: 9 },
  banana: { lengthCm: 20, widthCm: 4 },
  pineapple: { lengthCm: 30, widthCm: 12 },
  durian: { lengthCm: 22, widthCm: 17 },
  ...small.SIZES,
  ...medium.SIZES,
  ...large.SIZES,
  ...xlarge.SIZES,
  ...melons.SIZES,
};

/**
 * Drawings that reach beyond the fruit's measured length, as a multiple of it
 * (a pineapple's crown sits above its 20 cm body). Used to pick the framing.
 */
const extentOf = (module) => module.EXTENT ?? {};

export const EXTENT = {
  pineapple: 1.55,
  ...extentOf(large),
  ...extentOf(xlarge),
  ...extentOf(melons),
};

/** A plain stand-in for a fruit that hasn't been drawn yet. */
function placeholder(art, { cx, cy, L, W }) {
  const d = oval(cx, cy, W / 2, L / 2, { seed: 7 });
  art.body(d, { fill: '#C9B48A', cx, cy, rx: W / 2, ry: L / 2 });
  art.ink(ellipse(cx, cy, W * 0.12, L * 0.12), { width: 1.4, color: shade('#C9B48A', -0.4), double: false });
}

export function drawingFor(name) {
  return DRAWINGS[name] ?? placeholder;
}
