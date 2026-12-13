import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { useHandTone } from '@/features/preferences/handTone';
import { spacing, useCalmMotion, useTheme } from '@/theme';

import { BabyStill } from './BabyStill';
import { createRenderer, pixelsPerUnit, type BabyRenderer, type View as Camera } from './renderer';
import { sceneForDay } from './rig';
import { heartRate, skinRamp } from './timeline';

type Props = { day: number; size: number };

/** Picks a scale bar between about 50 and 110 pixels: 1, 2 or 5 times a power of ten. */
function scaleBar(mmPerPixel: number): { mm: number; px: number } {
  const target = 80 * mmPerPixel;
  const power = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 5, 10].map((m) => m * power).reduce((best, v) => (Math.abs(v - target) < Math.abs(best - target) ? v : best));
  return { mm: step, px: step / mmPerPixel };
}

function formatMm(mm: number): string {
  if (mm >= 10) return `${+(mm / 10).toFixed(1)} cm`;
  if (mm >= 1) return `${+mm.toFixed(1)} mm`;
  return `${+mm.toFixed(2)} mm`;
}

/**
 * The 3D baby on the web: a WebGL canvas you can turn (drag), zoom (pinch or scroll) and reset
 * (double-tap). It draws only when something changes, except for the beating heart, which is
 * still for people who prefer reduced motion. Without WebGL2 it shows the week's drawing instead.
 */
export function BabyViewer({ day, size }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BabyRenderer | null>(null);
  const camera = useRef<Camera>({ yaw: 0, pitch: 0, zoom: 1 });
  const quality = useRef(1);
  const frame = useRef(0);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const calm = useCalmMotion();
  const tone = useHandTone();
  const { colors } = useTheme();
  const scene = useMemo(() => sceneForDay(day), [day]);
  const skin = useMemo(() => skinRamp(day, tone), [day, tone]);
  const lastEra = useRef<string | null>(null);
  const live = useRef({ scene, skin, calm, day });
  useLayoutEffect(() => {
    live.current = { scene, skin, calm, day };
  });

  // Create the renderer once.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      rendererRef.current = createRenderer(canvas);
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      cancelAnimationFrame(frame.current);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const draw = (time = performance.now(), interacting = false) => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const { scene: s, skin: k, calm: still, day: d } = live.current;
    const bpm = heartRate(d);
    const phase = ((time / 1000) * bpm) / 60;
    const beat = s.heart >= 0 && !still ? 0.07 * Math.pow(Math.max(0, Math.sin(phase * Math.PI * 2)), 6) : 0;
    const started = performance.now();
    try {
      renderer.render(camera.current, { beat, skin: k, quality: interacting ? Math.min(0.6, quality.current) : quality.current, wobble: Math.floor(time / 166) * 0.37 });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    // Slow devices draw at a lower resolution.
    const spent = performance.now() - started;
    if (!interacting && spent > 45 && quality.current > 0.55) quality.current -= 0.15;
  };

  // A new day: load its shapes, and face the default view when the stage changes.
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    try {
      renderer.setScene(scene);
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    if (lastEra.current !== scene.era) {
      camera.current = { yaw: scene.view.yaw, pitch: scene.view.pitch, zoom: camera.current.zoom };
      lastEra.current = scene.era;
    }
    draw();
  }, [scene, skin]);

  // Size the canvas for the screen's pixel density (at most 1.75×, to keep phones cool).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !rendererRef.current) return;
    const ratio = Math.min(1.75, window.devicePixelRatio || 1);
    rendererRef.current.resize(size * ratio, size * ratio);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    draw();
  }, [size]);

  // The heartbeat (when there's a heart to see and motion is welcome), about 24 frames a second.
  useEffect(() => {
    if (scene.heart < 0 || calm) return;
    let last = 0;
    const tick = (time: number) => {
      frame.current = requestAnimationFrame(tick);
      if (document.hidden || time - last < 41) return;
      last = time;
      draw(time);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [scene.heart, calm]);

  // Turning and zooming with a finger, a mouse, a trackpad or the keyboard.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    let settle = 0;
    const limits = () => live.current.scene.limits;
    const apply = (yaw: number, pitch: number, z: number) => {
      const l = limits();
      const nextYaw = l.yaw >= 180 ? yaw : Math.max(-l.yaw, Math.min(l.yaw, yaw));
      camera.current = { yaw: nextYaw, pitch: Math.max(l.pitchMin, Math.min(l.pitchMax, pitch)), zoom: Math.max(0.7, Math.min(3, z)) };
      setZoom(camera.current.zoom);
      draw(performance.now(), true);
      window.clearTimeout(settle);
      settle = window.setTimeout(() => draw(), 140);
    };
    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const next = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, next);
      const c = camera.current;
      if (pointers.size === 1) {
        apply(c.yaw - (next.x - prev.x) * 0.45, c.pitch + (next.y - prev.y) * 0.35, c.zoom);
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) apply(c.yaw, c.pitch, c.zoom * (dist / pinch));
        pinch = dist;
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = camera.current;
      apply(c.yaw, c.pitch, c.zoom * Math.exp(-e.deltaY * 0.0015));
    };
    const reset = () => {
      const v = live.current.scene.view;
      apply(v.yaw, v.pitch, 1);
    };
    const key = (e: KeyboardEvent) => {
      const c = camera.current;
      const moves: Record<string, [number, number, number]> = {
        ArrowLeft: [c.yaw - 15, c.pitch, c.zoom],
        ArrowRight: [c.yaw + 15, c.pitch, c.zoom],
        ArrowUp: [c.yaw, c.pitch + 10, c.zoom],
        ArrowDown: [c.yaw, c.pitch - 10, c.zoom],
        '+': [c.yaw, c.pitch, c.zoom * 1.2],
        '=': [c.yaw, c.pitch, c.zoom * 1.2],
        '-': [c.yaw, c.pitch, c.zoom / 1.2],
      };
      if (moves[e.key]) {
        e.preventDefault();
        apply(...moves[e.key]);
      } else if (e.key === '0' || e.key === 'Home') reset();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('dblclick', reset);
    canvas.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(settle);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('dblclick', reset);
      canvas.removeEventListener('keydown', key);
    };
  }, []);

  if (failed) return <BabyStill day={day} size={size} />;

  const bar = scaleBar(scene.mmPerUnit / pixelsPerUnit(size, zoom));

  return (
    <View style={{ width: size, height: size }}>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label={`A 3D drawing of the baby on day ${day}. Drag to turn it, pinch or scroll to zoom, double-tap to reset.`}
        style={{ width: size, height: size, display: 'block', touchAction: 'none', cursor: 'grab', outline: 'none' }}
      />
      <View style={styles.scale} pointerEvents="none">
        <View style={[styles.bar, { width: bar.px, borderColor: colors.ink }]} />
        <Text variant="caption" tone="soft">
          {formatMm(bar.mm)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scale: { position: 'absolute', left: spacing.sm, bottom: spacing.xs, alignItems: 'flex-start', gap: 2 },
  bar: { height: 6, borderLeftWidth: 2, borderRightWidth: 2, borderBottomWidth: 2 },
});
