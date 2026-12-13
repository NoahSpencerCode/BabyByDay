#!/usr/bin/env node
// Renders every week's size pictures for the app.
//
//   npm run art            (needs python3 with Pillow, for WebP)
//
// Reads the painted pictures in art/generated (see art/grok/README.md) and
// content/sizes/weeks.json, then writes:
//   public/art/hands/<framing>-<tone>.<hash>.webp   the hand, per framing and skin tone
//   public/art/fruit/week-<n>.<hash>.webp           each week's fruit, on its framing's canvas
//   public/art/baby/week-<n>[-<tone>].<hash>.webp   each week's embryo or fetus, same canvases
//   public/art/thumb/…                              small composites for the gallery
//   src/features/sizes/art.generated.json           where everything is, for the app
// File names carry a content hash, so they can be cached forever. The results
// are committed: the pictures can only be made on a machine with Grok Build.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CARD, OUT_SCALE, TONED_FROM, babyAsset, babyLayout, babySVG, canvasFor, framingFor, fruitAsset, fruitLayout, fruitSVG, handsSVG } from '../art/compose.mjs';
import { TONES } from '../art/hands.mjs';
import { renderPNG } from '../art/render.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public', 'art');
const manifestFile = join(root, 'src', 'features', 'sizes', 'art.generated.json');
const weeks = JSON.parse(readFileSync(join(root, 'content', 'sizes', 'weeks.json'), 'utf8'));
const stage = mkdtempSync(join(tmpdir(), 'bbd-art-out-'));
const started = Date.now();

/** Pictures rendered so far, as PNG in the staging folder; each becomes a WebP with a hashed name. */
const pending = [];
function save(dir, base, png) {
  mkdirSync(join(stage, dir), { recursive: true });
  writeFileSync(join(stage, dir, `${base}.png`), png);
  const slot = { dir, base, path: null };
  pending.push(slot);
  return slot;
}

const missing = [];
const manifest = { card: CARD, framings: {}, weeks: {} };

// Each week's fruit and baby, and which framings they need.
const plans = [];
for (const row of weeks) {
  const fruit = row.fruit;
  if (!fruitAsset(fruit.name)) missing.push(`week ${row.week}: no picture of ${fruit.name}`);
  if (!babyAsset(row.week)) missing.push(`week ${row.week}: no picture of the baby`);
  if (!fruitAsset(fruit.name) || !babyAsset(row.week)) continue;
  const fruitPlan = fruitLayout(fruit);
  const babyPlan = babyLayout(row.week);
  plans.push({ row, fruitPlan, fruitFraming: framingFor(fruitPlan), babyPlan, babyFraming: framingFor(babyPlan) });
}
if (missing.length) {
  console.error(`Missing pictures:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}

const used = new Set(plans.flatMap((p) => [p.fruitFraming, p.babyFraming]));
for (const framing of Object.keys({ close: 1, far: 1, arm: 1, farthest: 1 }).filter((f) => used.has(f))) {
  const c = canvasFor(framing);
  manifest.framings[framing] = { k: c.k, viewBox: [c.x, c.y, c.w, c.h], hands: {} };
  for (const tone of TONES) manifest.framings[framing].hands[tone] = save('hands', `${framing}-${tone}`, renderPNG(handsSVG(framing, tone), CARD.w * OUT_SCALE));
}

for (const { row, fruitPlan, fruitFraming, babyPlan, babyFraming } of plans) {
  const { week, fruit } = { week: row.week, fruit: row.fruit };
  const entry = {
    framing: fruitFraming,
    fruit: save('fruit', `week-${week}`, renderPNG(fruitSVG(fruitFraming, fruit, { layout: fruitPlan }), CARD.w * OUT_SCALE)),
    thumb: save('thumb', `week-${week}`, renderPNG(fruitSVG(fruitFraming, fruit, { layout: fruitPlan, withHands: 'medium', outWidth: 360 }), 360)),
  };
  const art = {};
  if (week >= TONED_FROM) {
    for (const tone of TONES) art[tone] = save('baby', `week-${week}-${tone}`, renderPNG(babySVG(babyFraming, week, { tone, layout: babyPlan }), CARD.w * OUT_SCALE));
  } else {
    // Before the skin takes on a tone of its own, one picture serves everyone.
    const one = save('baby', `week-${week}`, renderPNG(babySVG(babyFraming, week, { layout: babyPlan }), CARD.w * OUT_SCALE));
    for (const tone of TONES) art[tone] = one;
  }
  const thumb = save('thumb', `baby-${week}`, renderPNG(babySVG(babyFraming, week, { layout: babyPlan, withHands: 'medium', outWidth: 360 }), 360));
  entry.baby = { framing: babyFraming, art, thumb };
  manifest.weeks[week] = entry;
  process.stdout.write(`week ${String(week).padStart(2)}  ${fruit.name.padEnd(24)} ${fruitFraming.padEnd(9)} baby ${babyFraming}\n`);
}

// PNG → WebP (Pillow), then hashed names in public/art.
execFileSync('python3', [join(root, 'art', 'codec.py'), 'encode', stage, '82'], { stdio: 'inherit' });
rmSync(publicDir, { recursive: true, force: true });
let bytes = 0;
for (const slot of pending) {
  const webp = readFileSync(join(stage, slot.dir, `${slot.base}.webp`));
  const name = `${slot.base}.${createHash('sha256').update(webp).digest('hex').slice(0, 10)}.webp`;
  mkdirSync(join(publicDir, slot.dir), { recursive: true });
  writeFileSync(join(publicDir, slot.dir, name), webp);
  slot.path = `/art/${slot.dir}/${name}`;
  bytes += webp.length;
}
rmSync(stage, { recursive: true, force: true });

writeFileSync(manifestFile, `${JSON.stringify(manifest, (key, value) => (value && value.dir && 'path' in value ? value.path : value), 2)}\n`);
console.log(`\n${Object.keys(manifest.weeks).length} weeks, ${pending.length} pictures, ${(bytes / 1024 / 1024).toFixed(1)} MB in ${((Date.now() - started) / 1000).toFixed(1)} s`);
