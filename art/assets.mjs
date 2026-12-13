// The size art's pictures: the hand, the fruits and the baby, painted with
// Grok Build and prepared by art/grok/prepare.py into art/generated/ (WebP,
// with art/generated/assets.json saying how to place each at true size).
//
// The SVG renderer reads PNG, so the first picture asked for decodes them all
// once with Python's Pillow (art/codec.py) into a temporary folder.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const generated = join(root, 'art', 'generated');

/** Calibration for every picture (see art/grok/prepare.py). */
export const ASSETS = JSON.parse(readFileSync(join(generated, 'assets.json'), 'utf8'));

let decoded = null;
function decodedDir() {
  if (!decoded) {
    decoded = mkdtempSync(join(tmpdir(), 'bbd-art-'));
    execFileSync('python3', [join(root, 'art', 'codec.py'), 'decode', generated, decoded], { stdio: ['ignore', 'ignore', 'inherit'] });
    process.on('exit', () => rmSync(decoded, { recursive: true, force: true }));
  }
  return decoded;
}

const uris = new Map();
/** A picture as a PNG data URI, for an SVG <image>. `file` is relative to art/generated. */
export function dataUri(file) {
  const png = file.replace(/\.webp$/, '.png');
  if (!uris.has(png)) uris.set(png, `data:image/png;base64,${readFileSync(join(decodedDir(), png)).toString('base64')}`);
  return uris.get(png);
}

/** An SVG <image> of a picture whose pixel (px, py) lands at (x, y) mm, at `pxPerMm`. */
export function placed(file, { size, pxPerMm }, px, py, x, y, extra = '') {
  const k = pxPerMm;
  const n = (v) => Number(v.toFixed(4));
  return `<image href="${dataUri(file)}" x="${n(x - px / k)}" y="${n(y - py / k)}" width="${n(size[0] / k)}" height="${n(size[1] / k)}" preserveAspectRatio="none"${extra}/>`;
}
