// Renders a contact sheet of the 3D baby for chosen days in headless Chrome, so the anatomy can be
// checked by eye without running the app.
//
//   node scripts/baby3d-sheet.mjs <out.png> 1 6 12 22 30 45 70 140 266
//   node scripts/baby3d-sheet.mjs <out.png> '[{"day":40,"yaw":90},{"day":40,"yaw":-90}]'
//
// Needs Google Chrome. The renderer and rig are the app's own (src/features/baby3d), with their
// TypeScript types stripped by Node.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [out, ...rest] = process.argv.slice(2);
if (!out || rest.length === 0) {
  console.error('Usage: node scripts/baby3d-sheet.mjs <out.png> <days… | JSON list>');
  process.exit(1);
}
const items = rest.length === 1 && rest[0].startsWith('[') ? JSON.parse(rest[0]) : rest.map(Number);
const cell = Number(process.env.CELL ?? 300);

const dir = mkdtempSync(join(tmpdir(), 'baby3d-'));
for (const name of ['math', 'rig', 'shaders', 'renderer']) {
  const source = readFileSync(join(root, 'src/features/baby3d', `${name}.ts`), 'utf8');
  const js = stripTypeScriptTypes(source, { mode: 'strip' }).replace(/from '\.\/(\w+)'/g, "from './$1.js'");
  writeFileSync(join(dir, `${name}.js`), js);
}
writeFileSync(
  join(dir, 'index.html'),
  `<!doctype html><html><body style="margin:0;background:#FBF6EC"><canvas id="sheet"></canvas>
<script type="module">
import { createRenderer } from './renderer.js';
import { sceneForDay } from './rig.js';
try {
  const items = ${JSON.stringify(items)};
  const cell = ${cell};
  const cols = Math.min(items.length, Number(${process.env.COLS ?? 5}));
  const sheet = document.getElementById('sheet');
  sheet.width = cols * cell;
  sheet.height = Math.ceil(items.length / cols) * (cell + 26);
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#FBF6EC';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  const glCanvas = document.createElement('canvas');
  const renderer = createRenderer(glCanvas, { preserveDrawingBuffer: true });
  renderer.resize(cell * 2, cell * 2);
  items.forEach((item, i) => {
    const it = typeof item === 'number' ? { day: item } : item;
    const scene = sceneForDay(it.day);
    renderer.setScene(scene);
    renderer.render({ yaw: it.yaw ?? scene.view.yaw, pitch: it.pitch ?? scene.view.pitch, zoom: it.zoom ?? 1 });
    const x = (i % cols) * cell, y = Math.floor(i / cols) * (cell + 26);
    ctx.drawImage(glCanvas, x, y, cell, cell);
    ctx.fillStyle = '#4B2E39';
    ctx.font = '14px sans-serif';
    ctx.fillText('day ' + it.day + ' · ' + scene.era + ' · ' + scene.prims.length + ' shapes · 1 unit = ' + scene.mmPerUnit.toFixed(3) + ' mm', x + 6, y + cell + 17);
  });
  window.sheetSize = [sheet.width, sheet.height];
} catch (e) {
  window.sheetError = String(e && e.message || e);
}
</script></body></html>`,
);

const server = createServer((req, res) => {
  const file = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = mkdtempSync(join(tmpdir(), 'baby3d-chrome-'));
const debugPort = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn(CHROME, ['--headless=new', `--user-data-dir=${profile}`, `--remote-debugging-port=${debugPort}`, '--no-first-run', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list = [];
for (let i = 0; i < 60 && !list.some((t) => t.type === 'page'); i++) {
  try {
    list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  } catch {}
  await sleep(200);
}
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
let nextId = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((res) => { const id = ++nextId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value;

await send('Page.enable');
await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
let size = null;
let error = null;
const started = Date.now();
while (!size && !error && Date.now() - started < 240000) {
  await sleep(500);
  size = await evaluate('window.sheetSize ?? null');
  error = await evaluate('window.sheetError ?? null');
}
try {
  if (error) throw new Error(error);
  if (!size) throw new Error('Timed out');
  await send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: size[0], height: size[1], scale: 1 } });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log(`Wrote ${out} (${size[0]}×${size[1]}) in ${((Date.now() - started) / 1000).toFixed(1)} s`);
} finally {
  ws.close();
  chrome.kill();
  server.close();
  rmSync(dir, { recursive: true, force: true });
  setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500);
}
if (error) process.exit(1);
