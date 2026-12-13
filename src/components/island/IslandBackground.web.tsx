import { useEffect, useRef } from 'react';
import { RoughGenerator } from 'roughjs/bin/generator';

import { isDaytime } from '@/lib/daylight';
import { motionForcedOff, useTheme } from '@/theme';

/**
 * The island behind the whole web app, drawn like a sketchbook page: a lagoon
 * along the bottom with drifting wave strokes, a small island whose palm
 * sways, clouds, and the sun or moon placed by the local time.
 *
 * Everything with a hand-drawn outline is sketched once with roughjs onto
 * offscreen sprites; each frame only moves those sprites and redraws the
 * cheap wave lines. It runs at about 30 fps, pauses in background tabs, and
 * draws a single still frame for people who prefer reduced motion.
 */

type Scheme = 'light' | 'dark';

type Colors = {
  ink: string;
  /** A soft wash of sky at the top of the page, fading into the paper. */
  skyTop: string;
  skyFade: string;
  sea: string;
  seaDeep: string;
  wave: string;
  foam: string;
  glint: string;
  sand: string;
  sandShade: string;
  trunk: string;
  frond: string;
  frondDark: string;
  coconut: string;
  cloud: string;
  cloudInk: string;
  sun: string;
  sunRay: string;
  sunGlow: string;
  moon: string;
  star: string;
  sail: string;
  hull: string;
  grain: number;
};

const COLORS: Record<Scheme, Colors> = {
  light: {
    ink: 'rgba(59, 42, 32, 0.82)',
    skyTop: 'rgba(143, 224, 250, 0.5)',
    skyFade: 'rgba(143, 224, 250, 0)',
    sea: '#A6F0E4',
    seaDeep: '#7CE3D7',
    wave: 'rgba(11, 138, 131, 0.55)',
    foam: 'rgba(255, 255, 255, 0.95)',
    glint: 'rgba(255, 255, 255, 0.95)',
    sand: '#FFE3A0',
    sandShade: '#F5C877',
    trunk: '#CB9159',
    frond: '#5CC750',
    frondDark: '#3FA83C',
    coconut: '#9A683C',
    cloud: '#FFFFFF',
    cloudInk: 'rgba(59, 42, 32, 0.26)',
    sun: '#FFC533',
    sunRay: 'rgba(255, 152, 56, 0.9)',
    sunGlow: 'rgba(255, 214, 102, 0.55)',
    moon: '#FFF6DA',
    star: 'rgba(255, 190, 60, 0.85)',
    sail: '#FFFFFF',
    hull: '#FF7A59',
    grain: 0.032,
  },
  dark: {
    ink: 'rgba(255, 244, 221, 0.66)',
    skyTop: 'rgba(31, 90, 120, 0.55)',
    skyFade: 'rgba(31, 90, 120, 0)',
    sea: '#1A6A78',
    seaDeep: '#145866',
    wave: 'rgba(79, 229, 216, 0.5)',
    foam: 'rgba(198, 246, 238, 0.6)',
    glint: 'rgba(138, 240, 230, 0.8)',
    sand: '#D2B272',
    sandShade: '#B39254',
    trunk: '#8E6540',
    frond: '#39914F',
    frondDark: '#286C42',
    coconut: '#6E4A2C',
    cloud: '#21566A',
    cloudInk: 'rgba(255, 244, 221, 0.3)',
    sun: '#FFC533',
    sunRay: 'rgba(255, 152, 56, 0.75)',
    sunGlow: 'rgba(255, 214, 102, 0.25)',
    moon: '#FFF4DD',
    star: 'rgba(255, 244, 221, 0.9)',
    sail: '#F2E6CB',
    hull: '#E0705A',
    grain: 0.05,
  },
};

type Sprite = { canvas: HTMLCanvasElement; ox: number; oy: number };

const generator = new RoughGenerator();

/** Paints roughjs shapes (as SVG paths) onto a canvas. */
function paint(ctx: CanvasRenderingContext2D, drawable: ReturnType<RoughGenerator['path']>) {
  for (const p of generator.toPaths(drawable)) {
    const path = new Path2D(p.d);
    if (p.fill && p.fill !== 'none') {
      ctx.fillStyle = p.fill;
      ctx.fill(path);
    }
    if (p.stroke && p.stroke !== 'none') {
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path);
    }
  }
}

/** A sprite canvas of w × h CSS pixels at the given pixel ratio; (ox, oy) is its anchor. */
function makeSprite(w: number, h: number, dpr: number, ox: number, oy: number, draw: (ctx: CanvasRenderingContext2D) => void): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * dpr);
  canvas.height = Math.ceil(h * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    draw(ctx);
  }
  return { canvas, ox, oy };
}

function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number, dpr: number, rotation = 0, scale = 1) {
  const w = sprite.canvas.width / dpr;
  const h = sprite.canvas.height / dpr;
  if (rotation || scale !== 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.drawImage(sprite.canvas, -sprite.ox, -sprite.oy, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(sprite.canvas, x - sprite.ox, y - sprite.oy, w, h);
  }
}

/** A deterministic random stream, so the scene is the same on every load. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Scene = {
  island: Sprite;
  fronds: Sprite;
  clouds: Sprite[];
  sun: Sprite;
  rays: Sprite;
  moon: Sprite;
  boat: Sprite;
  grain: CanvasPattern | null;
  stars: { x: number; y: number; r: number; phase: number }[];
  glints: { x: number; y: number; r: number; phase: number; speed: number }[];
};

function buildScene(u: number, dpr: number, c: Colors, w: number, h: number): Scene {
  const rough = { roughness: 1.1, bowing: 0.8, strokeWidth: Math.max(1.4, u * 0.32), stroke: c.ink };

  // The island: a sand mound with the trunk of the palm. Anchored at the trunk's crown.
  const iw = u * 46;
  const ih = u * 40;
  const crownX = iw * 0.56;
  const crownY = u * 4;
  const island = makeSprite(iw, ih, dpr, crownX, crownY, (ctx) => {
    const base = ih - u * 6;
    const sand = `M ${u * 2} ${base} C ${iw * 0.18} ${base - u * 9}, ${iw * 0.42} ${base - u * 12}, ${iw * 0.6} ${base - u * 11} S ${iw - u * 3} ${base - u * 4}, ${iw - u * 1.5} ${base} Z`;
    paint(ctx, generator.path(sand, { ...rough, seed: 11, fill: c.sand, fillStyle: 'solid' }));
    const shade = `M ${iw * 0.5} ${base - u * 1.5} C ${iw * 0.62} ${base - u * 6}, ${iw * 0.8} ${base - u * 5}, ${iw - u * 4} ${base - u * 1}`;
    paint(ctx, generator.path(shade, { ...rough, seed: 12, stroke: c.sandShade, strokeWidth: rough.strokeWidth * 1.4 }));
    // Trunk: a gentle curve with ring marks.
    const footX = iw * 0.44;
    const footY = base - u * 10.5;
    const trunk = `M ${footX - u * 1.6} ${footY} C ${footX - u * 0.5} ${footY - u * 12}, ${crownX - u * 3.5} ${crownY + u * 10}, ${crownX - u * 0.9} ${crownY + u * 0.5} L ${crownX + u * 0.9} ${crownY + u * 0.8} C ${crownX - u * 1.6} ${crownY + u * 11}, ${footX + u * 1.6} ${footY - u * 11}, ${footX + u * 1.6} ${footY} Z`;
    paint(ctx, generator.path(trunk, { ...rough, seed: 13, fill: c.trunk, fillStyle: 'solid' }));
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const x = footX + (crownX - footX) * t * t * 0.9 - u * 0.2;
      const y = footY + (crownY - footY) * t;
      paint(ctx, generator.line(x - u * 1.2, y + u * 0.3, x + u * 1.2, y - u * 0.3, { ...rough, seed: 20 + i, strokeWidth: rough.strokeWidth * 0.7 }));
    }
    // Grass tufts on the sand.
    for (const [gx, gs] of [
      [iw * 0.22, 1],
      [iw * 0.74, 0.8],
    ] as const) {
      const gy = base - u * 7;
      const tuft = `M ${gx - u * 1.6 * gs} ${gy + u} Q ${gx - u * 1.2 * gs} ${gy - u * 1.6 * gs} ${gx - u * 2.2 * gs} ${gy - u * 3 * gs} M ${gx} ${gy + u} Q ${gx} ${gy - u * 2 * gs} ${gx + u * 0.4 * gs} ${gy - u * 3.6 * gs} M ${gx + u * 1.6 * gs} ${gy + u} Q ${gx + u * 1.4 * gs} ${gy - u * 1.4 * gs} ${gx + u * 2.6 * gs} ${gy - u * 2.6 * gs}`;
      paint(ctx, generator.path(tuft, { ...rough, seed: 40 + Math.round(gx), stroke: c.frondDark }));
    }
  });

  // Palm fronds and coconuts, drawn around the crown so they can sway together.
  const fr = u * 15;
  const fronds = makeSprite(fr * 2, fr * 1.6, dpr, fr, fr * 0.55, (ctx) => {
    const cx = fr;
    const cy = fr * 0.55;
    const leaves: [number, number, number][] = [
      // angle (deg, 0 = right), length, droop
      [-160, 1.0, 0.5],
      [-120, 0.85, 0.3],
      [-75, 0.8, 0.25],
      [-30, 0.95, 0.4],
      [10, 1.0, 0.55],
      [165, 0.95, 0.6],
    ];
    leaves.forEach(([deg, len, droop], i) => {
      const a = (deg * Math.PI) / 180;
      const L = fr * 0.95 * len;
      const tipX = cx + Math.cos(a) * L;
      const tipY = cy + Math.sin(a) * L + droop * fr * 0.55;
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      const midX = cx + Math.cos(a) * L * 0.5;
      const midY = cy + Math.sin(a) * L * 0.5 - fr * 0.12;
      const wid = fr * 0.2;
      const leaf = `M ${cx} ${cy} Q ${midX + nx * wid} ${midY + ny * wid} ${tipX} ${tipY} Q ${midX - nx * wid * 0.6} ${midY - ny * wid * 0.6} ${cx} ${cy} Z`;
      paint(ctx, generator.path(leaf, { ...rough, seed: 60 + i, fill: i % 2 ? c.frond : c.frondDark, fillStyle: 'solid' }));
      paint(ctx, generator.path(`M ${cx} ${cy} Q ${midX} ${midY} ${tipX} ${tipY}`, { ...rough, seed: 70 + i, strokeWidth: rough.strokeWidth * 0.6 }));
    });
    for (const [dx, dy, s] of [
      [-0.9, 0.9, 71],
      [0.9, 1.1, 72],
      [0.1, 1.5, 73],
    ] as const) {
      paint(ctx, generator.circle(cx + dx * u, cy + dy * u, u * 2.1, { ...rough, seed: s, fill: c.coconut, fillStyle: 'solid' }));
    }
  });

  const cloud = (seed: number, scale: number) =>
    makeSprite(u * 26 * scale, u * 11 * scale, dpr, 0, 0, (ctx) => {
      const s = u * scale;
      const d = `M ${s * 3} ${s * 9} C ${s * 0.5} ${s * 9}, ${s * 0.8} ${s * 5}, ${s * 4} ${s * 5.2} C ${s * 4.5} ${s * 1.8}, ${s * 10} ${s * 1.2}, ${s * 11.5} ${s * 4} C ${s * 13} ${s * 1}, ${s * 19} ${s * 1.6}, ${s * 19} ${s * 5} C ${s * 23} ${s * 4.4}, ${s * 24.5} ${s * 9}, ${s * 21} ${s * 9} Z`;
      paint(ctx, generator.path(d, { ...rough, seed, fill: c.cloud, fillStyle: 'solid', stroke: c.cloudInk, strokeWidth: rough.strokeWidth * 0.7 }));
    });

  const sr = u * 5.5;
  const sun = makeSprite(sr * 2.6, sr * 2.6, dpr, sr * 1.3, sr * 1.3, (ctx) => {
    paint(ctx, generator.circle(sr * 1.3, sr * 1.3, sr * 2, { ...rough, seed: 81, fill: c.sun, fillStyle: 'solid' }));
    paint(ctx, generator.arc(sr * 1.3, sr * 1.3, sr * 1.3, sr * 1.3, Math.PI * 1.1, Math.PI * 1.45, false, { ...rough, seed: 82, stroke: 'rgba(255,255,255,0.75)' }));
  });
  const rays = makeSprite(sr * 4.6, sr * 4.6, dpr, sr * 2.3, sr * 2.3, (ctx) => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r1 = sr * 1.45;
      const r2 = sr * (i % 2 ? 1.95 : 2.2);
      paint(
        ctx,
        generator.line(sr * 2.3 + Math.cos(a) * r1, sr * 2.3 + Math.sin(a) * r1, sr * 2.3 + Math.cos(a) * r2, sr * 2.3 + Math.sin(a) * r2, {
          ...rough,
          seed: 90 + i,
          stroke: c.sunRay,
          strokeWidth: rough.strokeWidth * 1.2,
        }),
      );
    }
  });
  const moon = makeSprite(sr * 2.6, sr * 2.6, dpr, sr * 1.3, sr * 1.3, (ctx) => {
    const m = sr;
    const x = sr * 1.3;
    const y = sr * 1.3;
    const d = `M ${x + m * 0.35} ${y - m * 0.95} C ${x - m * 0.9} ${y - m * 0.8}, ${x - m * 1.05} ${y + m * 0.95}, ${x + m * 0.4} ${y + m * 0.95} C ${x + m * 0.75} ${y + m * 0.95}, ${x + m} ${y + m * 0.8}, ${x + m * 1.05} ${y + m * 0.65} C ${x - m * 0.25} ${y + m * 0.65}, ${x - m * 0.35} ${y - m * 0.65}, ${x + m * 0.35} ${y - m * 0.95} Z`;
    paint(ctx, generator.path(d, { ...rough, seed: 85, fill: c.moon, fillStyle: 'solid' }));
  });

  const boat = makeSprite(u * 9, u * 9, dpr, u * 4.5, u * 7.5, (ctx) => {
    const hull = `M ${u * 0.6} ${u * 6} L ${u * 8.4} ${u * 6} L ${u * 7} ${u * 7.6} L ${u * 2} ${u * 7.6} Z`;
    paint(ctx, generator.path(hull, { ...rough, seed: 95, fill: c.hull, fillStyle: 'solid', strokeWidth: rough.strokeWidth * 0.7 }));
    const sail = `M ${u * 4.6} ${u * 0.6} L ${u * 4.6} ${u * 5.6} L ${u * 1.4} ${u * 5.6} Z`;
    paint(ctx, generator.path(sail, { ...rough, seed: 96, fill: c.sail, fillStyle: 'solid', strokeWidth: rough.strokeWidth * 0.7 }));
    paint(ctx, generator.path(`M ${u * 5.2} ${u * 1.6} L ${u * 7.4} ${u * 5.6} L ${u * 5.2} ${u * 5.6} Z`, { ...rough, seed: 97, fill: c.sail, fillStyle: 'solid', strokeWidth: rough.strokeWidth * 0.7 }));
  });

  // Paper grain: a small tile of soft speckles, multiplied over everything.
  let grain: CanvasPattern | null = null;
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (tctx) {
    const rnd = random(7);
    for (let i = 0; i < 1400; i++) {
      const v = Math.round(90 + rnd() * 90);
      tctx.fillStyle = `rgba(${v}, ${v - 12}, ${v - 26}, ${c.grain * (0.4 + rnd())})`;
      tctx.fillRect(rnd() * 160, rnd() * 160, rnd() < 0.85 ? 1 : 2, 1);
    }
    grain = tctx.createPattern(tile, 'repeat');
  }

  const rnd = random(3);
  const stars = Array.from({ length: Math.round((w * h) / 26000) + 8 }, () => ({
    x: rnd(),
    y: rnd() * 0.55,
    r: 0.6 + rnd() * 1.3,
    phase: rnd() * Math.PI * 2,
  }));

  const glints = Array.from({ length: Math.max(6, Math.round(w / 90)) }, () => ({
    x: rnd(),
    y: 0.12 + rnd() * 0.75,
    r: u * (0.9 + rnd() * 1.1),
    phase: rnd() * Math.PI * 2,
    speed: 0.7 + rnd() * 1.1,
  }));

  return { island, fronds, clouds: [cloud(101, 1), cloud(102, 0.75), cloud(103, 0.6)], sun, rays, moon, boat, grain, stars, glints };
}

export function IslandBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { scheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const c = COLORS[scheme];
    const reduceMotion = motionForcedOff || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    let w = 0;
    let h = 0;
    let dpr = 1;
    let u = 4;
    let scene: Scene | null = null;
    let raf = 0;
    let last = 0;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      u = Math.max(3.2, Math.min(6.5, Math.min(w, h * 1.2) / 110));
      scene = buildScene(u, dpr, c, w, h);
    };

    const draw = (now: number) => {
      if (!scene) return;
      const t = reduceMotion ? 0 : now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const wide = w >= 900;
      const seaTop = h - Math.max(110, Math.min(200, h * 0.19));

      // Sun by day, moon and stars by night, travelling across the sky with the local time.
      const date = new Date();
      const hour = date.getHours() + date.getMinutes() / 60;
      const day = isDaytime(date);
      const span = day ? (hour - 6) / 13 : ((hour + 24 - 19) % 24) / 11;
      // Wide screens: a long arc across the open sky. Phones: low over the lagoon on the right,
      // like a sunrise or sunset, so it stays out from behind headings.
      const arc = Math.sin(Math.min(1, Math.max(0, span)) * Math.PI);
      const left = 280;
      const sx = wide ? left + (w - left - 50) * Math.min(1, Math.max(0, span)) : w * 0.8;
      const sy = wide ? h * 0.06 + u * 8 + (1 - arc) * h * 0.12 : seaTop - u * 9 - arc * u * 8;
      // A wash of sky from the top, and a soft glow around the sun or moon.
      const sky = ctx.createLinearGradient(0, 0, 0, seaTop * 0.8);
      sky.addColorStop(0, c.skyTop);
      sky.addColorStop(1, c.skyFade);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, seaTop);
      const glowR = u * (day ? 30 : 20);
      const glow = ctx.createRadialGradient(sx, sy, u * 3, sx, sy, glowR);
      glow.addColorStop(0, day ? c.sunGlow : 'rgba(255, 244, 221, 0.22)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - glowR, sy - glowR, glowR * 2, glowR * 2);
      if (day) {
        drawSprite(ctx, scene.rays, sx, sy, dpr, t * 0.05);
        drawSprite(ctx, scene.sun, sx, sy, dpr);
      } else {
        ctx.fillStyle = c.star;
        for (const s of scene.stars) {
          const a = 0.45 + 0.55 * Math.sin(t * 0.8 + s.phase) ** 2;
          ctx.globalAlpha = reduceMotion ? 0.8 : a;
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * seaTop, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawSprite(ctx, scene.moon, sx, sy, dpr);
      }

      // Clouds drift slowly to the right and wrap around.
      scene.clouds.forEach((cloud, i) => {
        const cw = cloud.canvas.width / dpr;
        const speed = [6, 4, 3][i];
        const base = [0.12, 0.55, 0.82][i] * (w + cw);
        const x = ((base + t * speed) % (w + cw)) - cw;
        const y = [0.1, 0.2, 0.05][i] * seaTop + u * 6;
        ctx.globalAlpha = scheme === 'dark' ? 0.6 : 0.92;
        drawSprite(ctx, cloud, x, y, dpr);
      });
      ctx.globalAlpha = 1;

      // The lagoon: a gently rising and falling surface.
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 20; x += 20) {
        const y = seaTop + Math.sin(x / 90 + t * 0.6) * 2.5 + Math.sin(x / 37 - t * 0.9) * 1.2;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = c.sea;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = Math.max(1.4, u * 0.32);
      ctx.beginPath();
      for (let x = 0; x <= w + 20; x += 20) {
        const y = seaTop + Math.sin(x / 90 + t * 0.6) * 2.5 + Math.sin(x / 37 - t * 0.9) * 1.2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = c.seaDeep;
      ctx.fillRect(0, seaTop + (h - seaTop) * 0.55, w, h);

      // A little boat on the horizon.
      const boatX = ((t * 5 + w * 0.62) % (w + 80)) - 40;
      drawSprite(ctx, scene.boat, boatX, seaTop + 2 + Math.sin(t * 1.3) * 1.5, dpr, Math.sin(t * 1.1) * 0.04);

      // The island, with its palm swaying from the crown.
      // On phones the island is smaller, fainter and half off-screen, so it never competes with text.
      const narrow = w < 700;
      const k = narrow ? 0.72 : 1;
      const iw = (scene.island.canvas.width / dpr) * k;
      const ih = (scene.island.canvas.height / dpr) * k;
      const islandLeft = wide ? w - iw - Math.min(120, w * 0.06) : -iw * 0.3;
      const islandTop = seaTop - ih + u * 9 * k;
      const crownX = islandLeft + scene.island.ox * k;
      const crownY = islandTop + scene.island.oy * k;
      ctx.globalAlpha = narrow ? 0.7 : 1;
      drawSprite(ctx, scene.island, crownX, crownY, dpr, 0, k);
      drawSprite(ctx, scene.fronds, crownX, crownY, dpr, Math.sin(t * 0.7) * 0.035 + Math.sin(t * 1.9) * 0.01, k);
      ctx.globalAlpha = 1;

      // Wave strokes in three bands, each drifting at its own pace.
      const bands = [
        { y: 0.22, gap: 120, len: 26, speed: 8, alpha: 0.75 },
        { y: 0.48, gap: 150, len: 34, speed: 12, alpha: 0.6 },
        { y: 0.76, gap: 180, len: 40, speed: 16, alpha: 0.5 },
      ];
      ctx.lineCap = 'round';
      bands.forEach((band, bi) => {
        const y0 = seaTop + (h - seaTop) * band.y;
        ctx.strokeStyle = bi === 0 ? c.foam : c.wave;
        ctx.globalAlpha = band.alpha;
        ctx.lineWidth = Math.max(1.4, u * 0.36);
        const shift = (t * band.speed + bi * 47) % band.gap;
        for (let x = -band.gap + shift + (bi % 2) * band.gap * 0.5; x < w + band.gap; x += band.gap) {
          const bob = Math.sin(t * 0.9 + x * 0.02) * 1.5;
          ctx.beginPath();
          ctx.moveTo(x, y0 + bob);
          ctx.quadraticCurveTo(x + band.len * 0.25, y0 - 5 + bob, x + band.len * 0.5, y0 + bob);
          ctx.quadraticCurveTo(x + band.len * 0.75, y0 + 5 + bob, x + band.len, y0 + bob);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;

      // Sunlight glinting on the water: little four-point sparkles that twinkle.
      ctx.fillStyle = c.glint;
      for (const g of scene.glints) {
        const a = reduceMotion ? 0.7 : Math.max(0, Math.sin(t * g.speed + g.phase));
        if (a < 0.05) continue;
        const gx = g.x * w;
        const gy = seaTop + (h - seaTop) * g.y;
        const r = g.r * (0.6 + 0.4 * a);
        ctx.globalAlpha = a * 0.9;
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.quadraticCurveTo(gx, gy, gx + r, gy);
        ctx.quadraticCurveTo(gx, gy, gx, gy + r);
        ctx.quadraticCurveTo(gx, gy, gx - r, gy);
        ctx.quadraticCurveTo(gx, gy, gx, gy - r);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (scene.grain) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = scene.grain;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 33) return;
      last = now;
      draw(now);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      // Paint a frame straight away, so the island is there even before (or without) animation frames.
      draw(performance.now());
      if (!reduceMotion) raf = requestAnimationFrame(tick);
    };

    resize();
    start();

    const onResize = () => {
      resize();
      if (reduceMotion) draw(performance.now());
    };
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else start();
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    // The sun and moon move with the clock; a still frame is redrawn now and then.
    const clock = reduceMotion ? window.setInterval(() => draw(performance.now()), 5 * 60_000) : 0;
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(clock);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [scheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}
    />
  );
}
