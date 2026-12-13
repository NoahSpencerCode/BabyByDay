import { type Scene } from './rig';
import { INK, MAX_PRIMS, VERTEX, sceneSource } from './shaders';

/**
 * Draws a 3D baby scene into a canvas with WebGL2: framework-free, so the app and the contact
 * sheet script (scripts/baby3d-sheet.mjs) share it.
 */

export type View = { yaw: number; pitch: number; zoom: number };
export type Skin = [string, string, string, string];

const FOV = 30;

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader didn't compile: ${log}`);
  }
  return shader;
}

function link(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Shader didn't link: ${gl.getProgramInfoLog(program)}`);
  return program;
}

/** Camera axes (right, up, back) as a column-major 3×3 matrix. */
export function cameraMatrix(yawDeg: number, pitchDeg: number): Float32Array {
  const y = (yawDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  const right = [Math.cos(y), 0, -Math.sin(y)];
  const back = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
  return new Float32Array([...right, ...up, ...back]);
}

export const FOCAL = 1 / Math.tan(((FOV / 2) * Math.PI) / 180);
/** Camera distance that fits the unit sphere around the scene at zoom 1. */
export const BASE_DISTANCE = 1.12 / Math.sin(((FOV / 2) * Math.PI) / 180);

/** How many pixels one scene unit spans at the center of the view (for the scale bar). */
export function pixelsPerUnit(cssSize: number, zoom: number) {
  return ((cssSize / 2) * FOCAL) / (BASE_DISTANCE / zoom);
}

export type BabyRenderer = {
  setScene(scene: Scene): void;
  render(view: View, options?: { beat?: number; skin?: Skin; quality?: number; wobble?: number }): void;
  resize(width: number, height: number): void;
  dispose(): void;
};

export function createRenderer(canvas: HTMLCanvasElement, opts: { preserveDrawingBuffer?: boolean } = {}): BabyRenderer {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: opts.preserveDrawingBuffer ?? false });
  if (!gl) throw new Error('WebGL2 is not available');

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const ink = link(gl, INK);
  const programs = new Map<string, WebGLProgram>();
  let program: WebGLProgram | null = null;
  let scene: Scene | null = null;
  const uniforms = new Float32Array(MAX_PRIMS * 12);

  let fbo: WebGLFramebuffer | null = null;
  let targets: WebGLTexture[] = [];
  let targetSize = [0, 0];

  function ensureTargets(w: number, h: number) {
    if (fbo && targetSize[0] === w && targetSize[1] === h) return;
    for (const t of targets) gl!.deleteTexture(t);
    if (fbo) gl!.deleteFramebuffer(fbo);
    fbo = gl!.createFramebuffer();
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
    targets = [0, 1].map((i) => {
      const tex = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0 + i, gl!.TEXTURE_2D, tex, 0);
      return tex;
    });
    gl!.drawBuffers([gl!.COLOR_ATTACHMENT0, gl!.COLOR_ATTACHMENT1]);
    targetSize = [w, h];
  }

  function setScene(next: Scene) {
    scene = next;
    if (next.prims.length > MAX_PRIMS) throw new Error(`Too many shapes (${next.prims.length})`);
    const key = `${next.heart}|${next.prims.map((p) => `${p.shape}.${p.flags}.${p.mat}`).join(',')}`;
    let found = programs.get(key);
    if (!found) {
      found = link(gl!, sceneSource(next.prims, next.heart));
      programs.set(key, found);
    }
    program = found;
    uniforms.fill(0);
    next.prims.forEach((p, i) => {
      uniforms.set([...p.a, p.r1, ...p.b, p.r2, p.k, p.extra[0], p.extra[1], p.extra[2]], i * 12);
    });
  }

  function render(view: View, options: { beat?: number; skin?: Skin; quality?: number; wobble?: number } = {}) {
    if (!scene || !program) return;
    const quality = options.quality ?? 1;
    const w = Math.max(1, Math.round(canvas.width * quality));
    const h = Math.max(1, Math.round(canvas.height * quality));
    ensureTargets(w, h);

    // Pass 1: the scene, into two textures (color, and normal/material/depth for the ink).
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
    gl!.viewport(0, 0, w, h);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.useProgram(program);
    const u = (name: string) => gl!.getUniformLocation(program!, name);
    gl!.uniform2f(u('uRes'), w, h);
    gl!.uniformMatrix3fv(u('uCam'), false, cameraMatrix(view.yaw, view.pitch));
    gl!.uniform1f(u('uDist'), BASE_DISTANCE / view.zoom);
    gl!.uniform1f(u('uFocal'), FOCAL);
    gl!.uniform1f(u('uBeat'), options.beat ?? 0);
    const somite = scene.prims.find((p) => p.extra[2] > 0 && p.shape === 1);
    gl!.uniform2f(u('uSomite'), somite ? somite.extra[2] : 0, somite ? somite.extra[3] : 0);
    const skin = (options.skin ?? ['#FBE3D3', '#F6C9B1', '#E7A79A', '#C97F86']).flatMap(hexToRgb);
    gl!.uniform3fv(u('uSkin'), new Float32Array(skin));
    gl!.uniform4fv(u('uP'), uniforms);
    const glassC = new Float32Array(8);
    const glassR = new Float32Array(8);
    const glassH = new Float32Array(8);
    scene.glass.slice(0, 2).forEach((g, i) => {
      glassC.set([...g.center, g.thickness], i * 4);
      glassR.set([...g.radii, g.above ?? -1e4], i * 4);
      glassH.set(g.hole ? [...g.hole.dir, g.hole.cos] : [0, 1, 0, 2], i * 4);
    });
    gl!.uniform4fv(u('uGlassC'), glassC);
    gl!.uniform4fv(u('uGlassR'), glassR);
    gl!.uniform4fv(u('uGlassH'), glassH);
    gl!.uniform1i(u('uGlassN'), Math.min(2, scene.glass.length));
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    // Pass 2: ink and paper, onto the canvas.
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.useProgram(ink);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, targets[0]);
    gl!.uniform1i(gl!.getUniformLocation(ink, 'uColor'), 0);
    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, targets[1]);
    gl!.uniform1i(gl!.getUniformLocation(ink, 'uInfo'), 1);
    gl!.uniform2f(gl!.getUniformLocation(ink, 'uRes'), canvas.width, canvas.height);
    gl!.uniform1f(gl!.getUniformLocation(ink, 'uWidth'), Math.max(1.2, canvas.width / 420));
    gl!.uniform1f(gl!.getUniformLocation(ink, 'uWobble'), options.wobble ?? 0);
    gl!.uniform3fv(gl!.getUniformLocation(ink, 'uInk'), new Float32Array(hexToRgb('#4B2E39')));
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  return {
    setScene,
    render,
    resize(width, height) {
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
    },
    dispose() {
      for (const p of programs.values()) gl!.deleteProgram(p);
      gl!.deleteProgram(ink);
      for (const t of targets) gl!.deleteTexture(t);
      if (fbo) gl!.deleteFramebuffer(fbo);
      gl!.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
