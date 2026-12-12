#!/usr/bin/env node
// Renders every week's fruit-in-hand art for the web app.
//
//   npm run art
//
// Reads content/sizes/weeks.json and the drawings in art/fruits, then writes:
//   public/art/hands/<framing>-<tone>.<hash>.png   the hands, per framing and skin tone
//   public/art/fruit/week-<n>.<hash>.png           each week's fruit, on its framing's canvas
//   public/art/thumb/week-<n>.<hash>.png           small composites for the gallery
//   src/features/sizes/art.generated.json          where everything is, for the app
// File names carry a content hash, so they can be cached forever. Netlify runs
// this before every web build; the PNGs themselves are not committed.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CARD, OUT_SCALE, canvasFor, framingFor, fruitSVG, handsSVG } from '../art/compose.mjs';
import { DRAWINGS, EXTENT, drawingFor } from '../art/fruits/index.mjs';
import { SKIN_TONES } from '../art/hands.mjs';
import { renderPNG } from '../art/render.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public', 'art');
const manifestFile = join(root, 'src', 'features', 'sizes', 'art.generated.json');
const weeks = JSON.parse(readFileSync(join(root, 'content', 'sizes', 'weeks.json'), 'utf8'));

rmSync(publicDir, { recursive: true, force: true });
for (const dir of ['hands', 'fruit', 'thumb']) mkdirSync(join(publicDir, dir), { recursive: true });

const started = Date.now();
let bytes = 0;

const render = renderPNG;

function save(dir, base, png) {
  const hash = createHash('sha256').update(png).digest('hex').slice(0, 10);
  const name = `${base}.${hash}.png`;
  writeFileSync(join(publicDir, dir, name), png);
  bytes += png.length;
  return `/art/${dir}/${name}`;
}

const manifest = { card: CARD, framings: {}, weeks: {} };
const missing = [];

// Which framings are in use, so unused hands aren't rendered.
const used = new Set();
for (const row of weeks) {
  if (!row.fruit) continue;
  used.add(framingFor(row.fruit.lengthCm * 10 * (EXTENT[row.fruit.name] ?? 1), row.fruit.widthCm * 10));
}

for (const framing of used) {
  const c = canvasFor(framing);
  manifest.framings[framing] = { k: c.k, viewBox: [c.x, c.y, c.w, c.h], mode: c.mode, hands: {} };
  for (const tone of Object.keys(SKIN_TONES)) {
    manifest.framings[framing].hands[tone] = save('hands', `${framing}-${tone}`, render(handsSVG(framing, tone), CARD.w * OUT_SCALE));
  }
}

for (const row of weeks) {
  if (!row.fruit) continue;
  const fruit = row.fruit;
  if (!DRAWINGS[fruit.name]) missing.push(`week ${row.week}: ${fruit.name}`);
  const framing = framingFor(fruit.lengthCm * 10 * (EXTENT[fruit.name] ?? 1), fruit.widthCm * 10);
  const draw = drawingFor(fruit.name);
  const layer = render(fruitSVG(framing, fruit, draw), CARD.w * OUT_SCALE);
  const thumb = render(fruitSVG(framing, fruit, draw, { withHands: 'medium', outWidth: 360 }), 360);
  manifest.weeks[row.week] = {
    framing,
    fruit: save('fruit', `week-${row.week}`, layer),
    thumb: save('thumb', `week-${row.week}`, thumb),
  };
  process.stdout.write(`week ${String(row.week).padStart(2)} ${fruit.name.padEnd(24)} ${framing}\n`);
}

writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\n${Object.keys(manifest.weeks).length} weeks, ${(bytes / 1024 / 1024).toFixed(1)} MB in ${((Date.now() - started) / 1000).toFixed(1)} s`);
if (missing.length) {
  console.warn(`\nNot drawn yet (placeholder used):\n  ${missing.join('\n  ')}`);
  if (process.argv.includes('--strict')) process.exit(1);
}
