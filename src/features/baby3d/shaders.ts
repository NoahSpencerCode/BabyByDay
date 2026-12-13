import { FLAG, SHAPE, type Prim } from './rig';

/**
 * GLSL for the 3D baby. Pass 1 ray-marches the scene's shapes (compiled into straight-line code,
 * so each day only uploads numbers) and shades them in a few flat, hand-drawn tones. Pass 2 finds
 * edges (outline, creases, color boundaries) and draws them in ink over a paper grain.
 */

export const MAX_PRIMS = 64;

export const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform mat3 uCam;
uniform float uDist;
uniform float uFocal;
uniform float uBeat;
uniform vec2 uSomite;
uniform vec3 uSkin[4];
uniform vec4 uP[${MAX_PRIMS * 3}];
uniform vec4 uGlassC[2];
uniform vec4 uGlassR[2];
uniform vec4 uGlassH[2];
uniform int uGlassN;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outInfo;

float smin(float a, float b, float k) {
  if (k <= 0.0) return min(a, b);
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float dot2(vec3 v) { return dot(v, v); }

float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2, out float h) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  if (l2 < 1e-9) { h = 0.0; return length(p - a) - max(r1, r2); }
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  h = clamp(y / l2, 0.0, 1.0);
  if (a2 <= 0.0) return min(length(p - a) - r1, length(p - b) - r2);
  float il2 = 1.0 / l2;
  float z = y - l2;
  float x2 = dot2(pa * l2 - ba * y);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

float sdEllipsoid(vec3 p, vec3 c, vec3 r, float ang) {
  vec3 q = p - c;
  float cs = cos(ang), sn = sin(ang);
  q.xy = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y);
  float k0 = length(q / r);
  float k1 = length(q / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-6);
}

float sdBox(vec3 p, vec3 c, vec3 b, float r) {
  vec3 q = abs(p - c) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Paired somite bumps on the back of a body segment (s0, s1: where it lies along the body).
float somites(vec3 q, vec3 a, vec3 b, float h, vec4 e, float r) {
  float s = mix(e.y, e.z, h);
  vec2 dir = normalize(b.xy - a.xy + vec2(1e-6, 0.0));
  vec2 dorsal = vec2(-dir.y, dir.x);
  vec3 off = q - mix(a, b, h);
  float l = max(length(off), 1e-4);
  float back = dot(off.xy, dorsal) / l;
  float side = abs(off.z) / l;
  float row = exp(-pow((side - 0.45) / 0.24, 2.0)) * smoothstep(-0.15, 0.55, back);
  float seg = 0.5 + 0.5 * cos(6.2831853 * s * uSomite.x);
  float region = smoothstep(0.22, 0.29, s) * (1.0 - smoothstep(0.86, 0.95, s));
  return uSomite.y * r * row * seg * seg * region;
}

float cells(vec3 q, vec4 e) {
  vec3 w = q * e.y;
  return e.z * sin(w.x + 1.3) * sin(w.y + 0.7) * sin(w.z + 2.1);
}
`;

/** GLSL for the scene's distance function: one block per shape, in order. */
export function mapSource(prims: Prim[], heart: number): string {
  const lines = ['vec2 map(vec3 p) {', '  float d = 1e3; float m = 0.0; float di; float h; vec3 q;'];
  prims.forEach((pr, i) => {
    const A = `uP[${i * 3}]`;
    const B = `uP[${i * 3 + 1}]`;
    const C = `uP[${i * 3 + 2}]`;
    lines.push(pr.flags & FLAG.mirror ? '  q = vec3(p.xy, abs(p.z));' : '  q = p;');
    switch (pr.shape) {
      case SHAPE.sphere:
        lines.push(`  di = length(q - ${A}.xyz) - ${A}.w${i === heart ? ' * (1.0 + uBeat)' : ''};`);
        break;
      case SHAPE.cone:
        lines.push(`  di = sdRoundCone(q, ${A}.xyz, ${B}.xyz, ${A}.w, ${B}.w, h);`);
        if (pr.flags & FLAG.somites) lines.push(`  di -= somites(q, ${A}.xyz, ${B}.xyz, h, ${C}, mix(${A}.w, ${B}.w, h));`);
        break;
      case SHAPE.ellipsoid:
        lines.push(`  di = sdEllipsoid(q, ${A}.xyz, ${B}.xyz, ${B}.w);`);
        break;
      case SHAPE.box:
        lines.push(`  di = sdBox(q, ${A}.xyz, ${B}.xyz, ${A}.w);`);
        break;
      case SHAPE.plane:
        lines.push(`  di = -dot(q - ${A}.xyz, ${B}.xyz);`);
        break;
      case SHAPE.shell:
        lines.push(`  di = abs(length(q - ${A}.xyz) - ${A}.w) - ${B}.w;`);
        break;
      default:
        lines.push('  di = 1e3;');
    }
    if (pr.flags & FLAG.cells) lines.push(`  di -= cells(q, ${C});`);
    if (pr.flags & FLAG.subtract) {
      if (pr.flags & FLAG.cut) lines.push('  if (-di > d - 0.002 && m < 32.0) m += 32.0;');
      lines.push(`  d = smax(d, -di, ${C}.x);`);
    } else {
      lines.push(`  if (di < d) m = ${pr.mat.toFixed(1)};`);
      lines.push(`  d = smin(d, di, ${C}.x);`);
    }
  });
  lines.push('  return vec2(d, m);', '}');
  return lines.join('\n');
}

const MAIN = `
vec3 calcNormal(vec3 p, float t) {
  float e = 0.0006 * max(t, 1.0);
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0, w = 1.0;
  for (int i = 1; i <= 4; i++) {
    float h = 0.025 * float(i);
    occ += (h - map(p + n * h).x) * w;
    w *= 0.6;
  }
  return clamp(1.0 - 3.0 * occ, 0.0, 1.0);
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void ramp(float m, out vec3 c0, out vec3 c1, out vec3 c2, out vec3 c3) {
  float b = mod(m, 32.0);
  if (b < 1.5) { c0 = uSkin[0]; c1 = uSkin[1]; c2 = uSkin[2]; c3 = uSkin[3]; }
  else if (b < 2.5) { c0 = vec3(1.0, 0.973, 0.925); c1 = vec3(0.965, 0.906, 0.812); c2 = vec3(0.91, 0.812, 0.682); c3 = vec3(0.804, 0.667, 0.533); }
  else if (b < 4.5) { c0 = vec3(0.973, 0.827, 0.827); c1 = vec3(0.937, 0.702, 0.71); c2 = vec3(0.859, 0.561, 0.596); c3 = vec3(0.722, 0.431, 0.478); }
  else if (b < 5.5) { c0 = vec3(0.863, 0.89, 0.98); c1 = vec3(0.749, 0.796, 0.949); c2 = vec3(0.604, 0.659, 0.871); c3 = vec3(0.467, 0.514, 0.749); }
  else if (b < 6.5) { c0 = vec3(1.0, 0.949, 0.761); c1 = vec3(0.984, 0.886, 0.604); c2 = vec3(0.922, 0.784, 0.451); c3 = vec3(0.788, 0.635, 0.325); }
  else if (b < 7.5) { c0 = vec3(1.0, 0.839, 0.8); c1 = vec3(0.976, 0.706, 0.647); c2 = vec3(0.918, 0.557, 0.502); c3 = vec3(0.788, 0.416, 0.384); }
  else if (b < 8.5) { c0 = vec3(0.353, 0.275, 0.314); c1 = vec3(0.271, 0.2, 0.239); c2 = vec3(0.2, 0.145, 0.176); c3 = vec3(0.141, 0.098, 0.125); }
  else if (b < 9.5) { c0 = vec3(0.91, 0.886, 0.957); c1 = vec3(0.827, 0.788, 0.918); c2 = vec3(0.71, 0.655, 0.839); c3 = vec3(0.573, 0.518, 0.714); }
  else if (b < 10.5) { c0 = vec3(0.969, 0.882, 0.769); c1 = vec3(0.929, 0.796, 0.639); c2 = vec3(0.851, 0.678, 0.514); c3 = vec3(0.722, 0.553, 0.4); }
  else { c0 = vec3(1.0, 0.941, 0.722); c1 = vec3(0.973, 0.863, 0.549); c2 = vec3(0.906, 0.761, 0.4); c3 = vec3(0.769, 0.608, 0.282); }
  if (m >= 32.0) { c2 = mix(c2, c1, 0.55); c3 = mix(c3, c2, 0.6); c1 = mix(c1, c0, 0.35); }
}

vec3 shade(vec3 p, vec3 n, vec3 rd, float m) {
  vec3 L = normalize(uCam * vec3(-0.55, 0.72, 0.5));
  float diff = clamp((dot(n, L) + 0.42) / 1.42, 0.0, 1.0);
  float v = diff * mix(0.62, 1.0, calcAO(p, n));
  float aa = max(fwidth(v) * 0.75, 0.004);
  v += (hash(floor(gl_FragCoord.xy / 2.0)) - 0.5) * 0.05;
  vec3 c0, c1, c2, c3;
  ramp(m, c0, c1, c2, c3);
  vec3 col = c3;
  col = mix(col, c2, smoothstep(0.17 - aa, 0.17 + aa, v));
  col = mix(col, c1, smoothstep(0.43 - aa, 0.43 + aa, v));
  col = mix(col, c0, smoothstep(0.75 - aa, 0.75 + aa, v));
  float rim = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
  return mix(col, c0 + vec3(0.03, 0.015, 0.0), rim * 0.28);
}

// Ray against an ellipsoid: entry and exit distances (or -1 when missed).
vec2 hitEllipsoid(vec3 ro, vec3 rd, vec3 c, vec3 r) {
  vec3 o = (ro - c) / r;
  vec3 d = rd / r;
  float a = dot(d, d), b = dot(o, d), cc = dot(o, o) - 1.0;
  float disc = b * b - a * cc;
  if (disc < 0.0) return vec2(-1.0);
  float s = sqrt(disc);
  return vec2((-b - s) / a, (-b + s) / a);
}

// How much glassy shell the ray passes through before it reaches the scene.
float glassPath(vec3 ro, vec3 rd, float tEnd, int i) {
  vec3 c = uGlassC[i].xyz;
  vec3 r = uGlassR[i].xyz;
  float th = uGlassC[i].w;
  vec2 outer = hitEllipsoid(ro, rd, c, r);
  if (outer.y < 0.0) return 0.0;
  float t0 = max(outer.x, 0.0), t1 = min(outer.y, tEnd);
  if (t1 <= t0) return 0.0;
  float path = 0.0;
  float dt = (t1 - t0) / 28.0;
  for (int k = 0; k < 28; k++) {
    vec3 p = ro + rd * (t0 + (float(k) + 0.5) * dt);
    vec3 u = (p - c) / r;
    float inner = length((p - c) / max(r - th, vec3(1e-3)));
    bool inShell = dot(u, u) <= 1.0 && inner >= 1.0;
    bool above = p.y >= uGlassR[i].w;
    bool hole = dot(normalize(p - c), uGlassH[i].xyz) > uGlassH[i].w;
    if (inShell && above && !hole) path += dt;
  }
  return path / max(th, 1e-4);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (2.0 * frag - uRes) / min(uRes.x, uRes.y);
  vec3 ro = uCam * vec3(0.0, 0.0, uDist);
  vec3 rd = normalize(uCam * vec3(uv, -uFocal));
  vec4 col = vec4(0.0);
  vec4 info = vec4(0.5, 0.5, 0.0, 1.0);
  float tHit = 1e9;
  float b = dot(ro, rd);
  float disc = b * b - (dot(ro, ro) - 1.45 * 1.45);
  if (disc > 0.0) {
    float sq = sqrt(disc);
    float t = max(-b - sq, 0.0);
    float tMax = -b + sq;
    for (int i = 0; i < 140; i++) {
      vec2 hm = map(ro + rd * t);
      if (hm.x < 0.0005 * t) { tHit = t; break; }
      t += hm.x * 0.82;
      if (t > tMax) break;
    }
    if (tHit < 1e8) {
      vec3 p = ro + rd * tHit;
      float m = map(p).y;
      vec3 n = calcNormal(p, tHit);
      col = vec4(shade(p, n, rd, m), 1.0);
      vec3 nv = transpose(uCam) * n;
      info = vec4(nv.xy * 0.5 + 0.5, m / 64.0, clamp((tHit - (uDist - 1.5)) / 3.0, 0.0, 1.0));
    }
  }
  for (int i = 0; i < 2; i++) {
    if (i >= uGlassN) break;
    float path = glassPath(ro, rd, tHit, i);
    float a = 1.0 - exp(-0.045 * path);
    vec3 glass = vec3(0.8, 0.93, 0.93);
    col.rgb = mix(col.rgb, glass, a * (col.a > 0.0 ? 0.5 : 1.0));
    col.a = max(col.a, a);
  }
  outColor = col;
  outInfo = info;
}
`;

export function sceneSource(prims: Prim[], heart: number): string {
  return `${COMMON}\n${mapSource(prims, heart)}\n${MAIN}`;
}

/** Pass 2: ink lines where the depth, the surface direction or the material changes; paper grain. */
export const INK = `#version 300 es
precision highp float;
uniform sampler2D uColor;
uniform sampler2D uInfo;
uniform vec2 uRes;
uniform float uWidth;
uniform float uWobble;
uniform vec3 uInk;
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / uRes;
  vec4 c = texture(uColor, uv);
  vec4 i0 = texture(uInfo, uv);
  float w = uWidth * (0.7 + 0.6 * noise(px * 0.03 + uWobble));
  float edge = 0.0;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.7853982;
    vec2 o = vec2(cos(a), sin(a)) * w / uRes;
    vec4 cn = texture(uColor, uv + o);
    vec4 inn = texture(uInfo, uv + o);
    edge = max(edge, smoothstep(0.06, 0.45, abs(cn.a - c.a)));
    if (c.a > 0.97 && cn.a > 0.97) {
      edge = max(edge, smoothstep(0.012, 0.028, abs(inn.a - i0.a)));
      edge = max(edge, smoothstep(0.32, 0.6, length(inn.xy - i0.xy)) * 0.8);
      edge = max(edge, step(0.4 / 64.0, abs(inn.b - i0.b)) * 0.75);
    }
  }
  float grain = 0.5 * noise(px * 0.8) + 0.5 * noise(px * 0.21);
  vec3 col = c.rgb * (0.955 + 0.075 * grain);
  float alpha = c.a;
  col = mix(col, uInk, edge);
  alpha = max(alpha, edge * 0.92);
  outColor = vec4(col * alpha, alpha);
}
`;
