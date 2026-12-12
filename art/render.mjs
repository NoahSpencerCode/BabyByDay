// Renders art SVG to PNG with resvg, using the app's own Nunito font for any
// labels, so pictures come out the same on every machine (and on Netlify).

import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const nunito = join(dirname(require.resolve('@expo-google-fonts/nunito/package.json')), '800ExtraBold', 'Nunito_800ExtraBold.ttf');

export function renderPNG(svg, width) {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: [nunito], loadSystemFonts: false, defaultFontFamily: 'Nunito' },
  })
    .render()
    .asPng();
}
