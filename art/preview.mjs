#!/usr/bin/env node
// Renders pictures to art/.preview/ for a quick look.
//
//   node art/preview.mjs                        every fruit
//   node art/preview.mjs mango "passion fruit"   just these fruits
//   node art/preview.mjs --baby 8 12 20 40       the embryo or fetus for these weeks
//   node art/preview.mjs --baby                  every week's baby
//   node art/preview.mjs --tone deep …           in another skin tone (light, medium, tan, deep)
//   node art/preview.mjs --sheet mine …          name the contact sheet (art/.preview/mine.png)
//   node art/preview.mjs --big …                 also write each picture 1000 px wide (-big.png)
//
// Writes one PNG per picture plus a contact sheet of them all.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { babyAsset, babyLayout, babySVG, fruitAsset, fruitLayout, fruitSVG, framingFor } from './compose.mjs';
import { renderPNG } from './render.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'art', '.preview');
mkdirSync(out, { recursive: true });

const args = process.argv.slice(2);
let tone = 'medium';
let sheetName = 'sheet';
let baby = false;
let big = false;
const names = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--tone') tone = args[++i];
  else if (args[i] === '--sheet') sheetName = args[++i];
  else if (args[i] === '--baby') baby = true;
  else if (args[i] === '--big') big = true;
  else names.push(args[i]);
}
const suffix = tone === 'medium' ? '' : `-${tone}`;
const table = JSON.parse(readFileSync(join(root, 'content', 'sizes', 'weeks.json'), 'utf8'));

/** Pictures to render: { label, file, framing, svg(width) }. */
const pictures = [];
if (baby) {
  const weeks = names.length ? names.map(Number) : table.map((row) => row.week);
  for (const week of weeks) {
    if (!babyAsset(week)) {
      console.warn(`week ${week}: no baby picture`);
      continue;
    }
    const layout = babyLayout(week);
    const framing = framingFor(layout);
    pictures.push({ label: `week ${week}`, file: `baby-${week}${suffix}`, framing, svg: (width) => babySVG(framing, week, { tone, layout, withHands: tone, outWidth: width }) });
  }
} else {
  const byName = new Map();
  for (const row of table) if (!byName.has(row.fruit.name)) byName.set(row.fruit.name, row.fruit);
  for (const name of names.length ? names : [...byName.keys()]) {
    const fruit = byName.get(name);
    if (!fruit || !fruitAsset(name)) {
      console.warn(`${name}: not in the size table, or no picture`);
      continue;
    }
    const layout = fruitLayout(fruit);
    const framing = framingFor(layout);
    pictures.push({ label: name, file: `${name.replace(/\s+/g, '-')}${suffix}`, framing, svg: (width) => fruitSVG(framing, fruit, { layout, withHands: tone, outWidth: width }) });
  }
}

const paper = (svg) => svg.replace('<defs>', '<rect x="-2000" y="-2000" width="5000" height="5000" fill="#FFFEFA"/><defs>');
const tiles = [];
for (const picture of pictures) {
  const png = renderPNG(paper(picture.svg(800)), 800);
  writeFileSync(join(out, `${picture.file}.png`), png);
  if (big) writeFileSync(join(out, `${picture.file}-big.png`), renderPNG(paper(picture.svg(1000)), 1000));
  tiles.push({ label: `${picture.label} · ${picture.framing}`, png });
  console.log(`${picture.label.padEnd(24)} ${picture.framing.padEnd(8)}  ${Math.round(png.length / 1024)} KB`);
}

// A contact sheet: four across, each tile 270 × 216 with its label underneath.
const cols = Math.min(4, tiles.length);
const rows = Math.ceil(tiles.length / cols);
const tw = 270;
const th = 216;
const sheet =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * (tw + 10) + 10}" height="${rows * (th + 38) + 10}">` +
  `<rect width="100%" height="100%" fill="#F3E6CF"/>` +
  tiles
    .map((t, i) => {
      const x = 10 + (i % cols) * (tw + 10);
      const y = 10 + Math.floor(i / cols) * (th + 38);
      return (
        `<rect x="${x}" y="${y}" width="${tw}" height="${th + 28}" rx="10" fill="#FFF9EA"/>` +
        `<image x="${x}" y="${y}" width="${tw}" height="${th}" href="data:image/png;base64,${t.png.toString('base64')}"/>` +
        `<text x="${x + tw / 2}" y="${y + th + 19}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="13" fill="#3B2A20">${t.label}</text>`
      );
    })
    .join('') +
  `</svg>`;
writeFileSync(join(out, `${sheetName}.png`), renderPNG(sheet, cols * (tw + 10) + 10));
console.log(`sheet: ${join(out, `${sheetName}.png`)}`);
