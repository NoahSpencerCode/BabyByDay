#!/usr/bin/env node
// Renders fruits in their hands to art/.preview/ for a quick look while drawing.
//
//   node art/preview.mjs                       every fruit that has a drawing
//   node art/preview.mjs mango "passion fruit"  just these
//   node art/preview.mjs --tone deep            in another skin tone
//   node art/preview.mjs --sheet mine mango     name the contact sheet (art/.preview/mine.png)
//
// Writes one PNG per fruit plus sheet.png, a contact sheet of them all.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canvasFor, framingFor, fruitSVG } from './compose.mjs';
import { renderPNG } from './render.mjs';
import { DRAWINGS, EXTENT, PREVIEW_SIZES, drawingFor } from './fruits/index.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'art', '.preview');
mkdirSync(out, { recursive: true });

const args = process.argv.slice(2);
let tone = 'medium';
let sheetName = 'sheet';
const names = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--tone') tone = args[++i];
  else if (args[i] === '--sheet') sheetName = args[++i];
  else names.push(args[i]);
}
// Sizes come from the weekly table (first week a fruit appears), else the drawing's own preview size.
const researched = {};
for (const row of JSON.parse(readFileSync(join(root, 'content', 'sizes', 'weeks.json'), 'utf8'))) {
  researched[row.fruit.name] ??= { lengthCm: row.fruit.lengthCm, widthCm: row.fruit.widthCm };
}
const list = (names.length ? names : Object.keys(DRAWINGS)).map((name) => ({
  name,
  ...(researched[name] ?? PREVIEW_SIZES[name] ?? { lengthCm: 6, widthCm: 5 }),
}));

const tiles = [];
for (const fruit of list) {
  const framing = framingFor(fruit.lengthCm * 10 * (EXTENT[fruit.name] ?? 1), fruit.widthCm * 10);
  const svg = fruitSVG(framing, fruit, drawingFor(fruit.name), { withHands: tone, outWidth: 450 });
  const png = renderPNG(svg, 450);
  const file = join(out, `${fruit.name.replace(/\s+/g, '-')}${tone === 'medium' ? '' : `-${tone}`}.png`);
  writeFileSync(file, png);
  tiles.push({ fruit, framing, file, svg });
  console.log(`${fruit.name.padEnd(22)} ${framing.padEnd(9)} k=${canvasFor(framing).k.toFixed(2)}  ${(png.length / 1024).toFixed(0)} KB`);
}

// Contact sheet: up to 4 across, each tile scaled down, labelled.
const cols = Math.min(4, tiles.length);
const tw = 240;
const th = 256 + 22;
const rows = Math.ceil(tiles.length / cols);
const images = tiles
  .map((t, i) => {
    const x = (i % cols) * tw;
    const y = Math.floor(i / cols) * th;
    // Give each tile its own ids, so masks and filters don't collide between tiles.
    const inner = t.svg
      .replace(/^<svg[^>]*>/, '')
      .replace(/<\/svg>$/, '')
      .replace(/id="([^"]+)"/g, `id="t${i}-$1"`)
      .replace(/url\(#([^)]+)\)/g, `url(#t${i}-$1)`);
    const vb = t.svg.match(/viewBox="([^"]+)"/)[1];
    return `<rect x="${x + 4}" y="${y + 4}" width="${tw - 8}" height="${th - 8}" rx="10" fill="#FBF3E4"/><svg x="${x + 4}" y="${y + 4}" width="${tw - 8}" height="${th - 30}" viewBox="${vb}">${inner}</svg><text x="${x + tw / 2}" y="${y + th - 12}" text-anchor="middle" font-family="Arial" font-size="13" fill="#3B2A20">${t.fruit.name} · ${t.framing}</text>`;
  })
  .join('');
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * tw}" height="${rows * th}"><rect width="100%" height="100%" fill="#EDE3D0"/>${images}</svg>`;
writeFileSync(join(out, `${sheetName}.png`), renderPNG(sheet, cols * tw));
console.log(`sheet: ${join(out, `${sheetName}.png`)}`);
