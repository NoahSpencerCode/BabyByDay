// Renders each week's code-drawn embryo or fetus alone on white, large, as the
// anatomy reference Grok repaints. Records how many pixels per millimetre each
// reference has, so the repainted picture can be put back at true size.
//
//   node refs.mjs <appDir> <outDir> [weeks…]
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const [appDir, outDir, ...weekArgs] = process.argv.slice(2);
const { Art } = await import(`${appDir}/art/kit.mjs`);
const { babyBox, drawBaby } = await import(`${appDir}/art/baby/index.mjs`);
const { renderPNG } = await import(`${appDir}/art/render.mjs`);
mkdirSync(outDir, { recursive: true });

const weeks = weekArgs.length ? weekArgs.map(Number) : Array.from({ length: 40 }, (_, i) => i + 3);
const metaFile = `${outDir}/baby-meta.json`;
const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {};
for (const week of weeks) {
  const { w, h } = babyBox(week);
  const pad = 0.1 * Math.max(w, h);
  const vw = w + pad * 2;
  const vh = h + pad * 2;
  const outWidth = vw >= vh ? 1024 : Math.round((1024 * vw) / vh);
  const k = outWidth / vw;
  const art = new Art({ k, seed: `baby-${week}`, wobblePx: 0.9, grainStrength: 0.3 });
  drawBaby(art, { week, cx: 0, cy: 0, tone: 'medium', scale: 1 });
  const svg = art
    .svg({ x: -vw / 2, y: -vh / 2, w: vw, h: vh, outWidth })
    .replace('<defs>', `<rect x="${-vw * 2}" y="${-vh * 2}" width="${vw * 4}" height="${vh * 4}" fill="#FFFFFF"/><defs>`);
  writeFileSync(`${outDir}/baby-${week}.png`, renderPNG(svg, outWidth));
  meta[week] = { w, h, vw, vh, outWidth, outHeight: Math.round((outWidth * vh) / vw), pxPerMm: k };
  console.log(`week ${week}: ${w.toFixed(2)} × ${h.toFixed(2)} mm, ${outWidth} px wide`);
}
writeFileSync(metaFile, JSON.stringify(meta, null, 1));
