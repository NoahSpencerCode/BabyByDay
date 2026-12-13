#!/usr/bin/env node
// Draws the app icon (a sprout growing under a sun, on lagoon water) as SVG and
// renders every size Expo needs into assets/images.
//
//   npm run icons
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'images');
mkdirSync(out, { recursive: true });

const INK = '#3B2A20';
const PAPER = '#FFF9EA';
const LAGOON_TOP = '#3DE0D0';
const LAGOON_BOTTOM = '#12A89F';

/**
 * A round window onto the island: paper sky, a band of lagoon, a sand island,
 * and a sprout growing from it. Drawn in a 1024 box around (512, 512).
 */
function emblem({ mono = false } = {}) {
  const ink = mono ? 'white' : INK;
  const fill = (color) => (mono ? 'none' : color);
  return `
  <defs><clipPath id="window"><circle cx="512" cy="512" r="300"/></clipPath></defs>
  <g stroke-linecap="round" stroke-linejoin="round">
    <circle cx="512" cy="512" r="300" fill="${fill(PAPER)}"/>
    <g clip-path="url(#window)">
      <path d="M180 650 C 300 622, 400 668, 512 646 S 712 620, 850 650 L850 860 L180 860 Z" fill="${fill('#8DEBDF')}"/>
      <path d="M180 650 C 300 622, 400 668, 512 646 S 712 620, 850 650" fill="none" stroke="${ink}" stroke-width="22"/>
      <path d="M262 760 q 40 -22 80 0 M600 742 q 40 -22 80 0" fill="none" stroke="${mono ? 'white' : '#0B8A83'}" stroke-width="20"/>
      <path d="M330 664 C 400 600, 624 600, 694 664 C 612 690, 412 690, 330 664 Z" fill="${fill('#FFE3A0')}" stroke="${ink}" stroke-width="22"/>
    </g>
    <circle cx="512" cy="512" r="300" fill="none" stroke="${ink}" stroke-width="28"/>
    <path d="M512 632 C 506 570, 508 500, 518 440" fill="none" stroke="${mono ? 'white' : '#4FBB47'}" stroke-width="30"/>
    <path d="M514 470 C 462 414, 384 410, 340 446 C 384 492, 462 500, 514 470 Z" fill="${fill('#5CC750')}" stroke="${ink}" stroke-width="24"/>
    <path d="M520 452 C 562 386, 650 374, 706 402 C 664 460, 584 478, 520 452 Z" fill="${fill('#5CC750')}" stroke="${ink}" stroke-width="24"/>
    <circle cx="660" cy="320" r="34" fill="${fill('#FFC533')}" stroke="${ink}" stroke-width="18"/>
  </g>`;
}

function svg({ size = 1024, background = true, rounded = false, inner = 1, mono = false } = {}) {
  const scale = inner;
  const offset = (1024 * (1 - scale)) / 2;
  const bg = background
    ? `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LAGOON_TOP}"/><stop offset="1" stop-color="${LAGOON_BOTTOM}"/></linearGradient></defs>
       <rect width="1024" height="1024" ${rounded ? 'rx="230"' : ''} fill="url(#g)"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    ${bg}
    <g transform="translate(${offset} ${offset}) scale(${scale})">${emblem({ mono })}</g>
  </svg>`;
}

function render(name, markup, width) {
  const png = new Resvg(markup, { fitTo: { mode: 'width', value: width } }).render().asPng();
  writeFileSync(join(out, name), png);
  console.log(`wrote assets/images/${name} (${width}px, ${png.length} bytes)`);
}

render('icon.png', svg(), 1024);
render('favicon.png', svg({ rounded: true }), 64);
render('splash-icon.png', svg({ background: false, inner: 0.9 }), 512);
// Android adaptive icons: the system crops to a circle or squircle, so the
// emblem stays inside the central safe zone (about 66%).
render('android-icon-foreground.png', svg({ background: false, inner: 0.62 }), 1024);
render(
  'android-icon-background.png',
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LAGOON_TOP}"/><stop offset="1" stop-color="${LAGOON_BOTTOM}"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/></svg>`,
  1024,
);
render('android-icon-monochrome.png', svg({ background: false, inner: 0.62, mono: true }), 1024);
