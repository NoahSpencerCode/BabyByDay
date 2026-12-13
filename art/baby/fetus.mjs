// The fetus, weeks 11–42: one parametric figure, drawn at true size.
//
// It lies on its back in profile with its head toward +x, curled as in the
// womb: chin toward the chest, a hand at the chin, the thighs drawn up over
// the belly and the shins folded back so the feet sit by the bottom. The
// folded near leg covers the groin at every week, so the drawing stays neutral.
//
//   params(week)   the week's sizes, from content/development/appearance.json
//   stages(week)   how far each visible change has come (ears, fat, hair, …),
//                  following that file's `features` and `draw` notes
//   figure(week)   the figure itself: tapered capsules and landmarks in mm,
//                  x from the rump toward the crown, y up from the palm
//   box / draw     the contract in index.mjs
//   measure(week)  the figure's sizes read back off its geometry, for checking
//
// Everything measurable comes from the JSON (see docs/baby-drawings.md):
// crown to rump is the box's width, the head is headLengthMm from crown to
// chin and headDepthMm from forehead to the back of the head, the belly is
// trunkDepthMm deep (less 7%: that number is girth ÷ π, and a belly is wider
// than it is deep), and each limb segment runs joint to joint at its listed
// length. Nothing is random.

import { readFileSync } from 'node:fs';

import { INK, mix } from '../kit.mjs';
import { Soft, bounds, cap, curve, union } from '../soft.mjs';
import { skinFor } from './skin.mjs';

export const WEEKS = Array.from({ length: 32 }, (_, i) => 11 + i);

// ---------- small helpers ----------

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const between = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const unit = (d) => [Math.cos(rad(d)), Math.sin(rad(d))];
const heading = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
/** A quarter turn counter-clockwise (y is up in the figure's own coordinates). */
const left = (v) => [-v[1], v[0]];
const push = (pt, d, by) => add(pt, mul(unit(d), by));

/** A value that changes over the weeks: straight lines between [week, value] points, level beyond the ends. */
function over(week, ...points) {
  if (week <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (week <= points[i][0]) {
      const [w0, v0] = points[i - 1];
      const [w1, v1] = points[i];
      return lerp(v0, v1, (week - w0) / (w1 - w0));
    }
  }
  return points[points.length - 1][1];
}

/** Points along a smooth curve through `pts` (centripetal Catmull–Rom), about `step(i)` mm apart on its i-th stretch. */
function smoothPath(pts, step) {
  const out = [];
  const n = pts.length;
  const knot = (a, b) => Math.sqrt(dist(a, b)) || 1e-6;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const t1 = knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    const count = Math.max(1, Math.ceil(dist(p1, p2) / (typeof step === 'function' ? step(i) : step)));
    for (let j = 0; j < count; j++) {
      const t = lerp(t1, t2, j / count);
      const blend = (a, b, ta, tb) => [0, 1].map((c) => ((tb - t) * a[c] + (t - ta) * b[c]) / (tb - ta));
      const a1 = blend(p0, p1, 0, t1);
      const a2 = blend(p1, p2, t1, t2);
      const a3 = blend(p2, p3, t2, t3);
      out.push(blend(blend(a1, a2, 0, t2), blend(a2, a3, t1, t3), t1, t2));
    }
  }
  out.push(pts[n - 1]);
  return out;
}

// ---------- the week's sizes ----------

const SOURCE = new URL('../../content/development/appearance.json', import.meta.url);
const BODY = {
  headLength: 'headLengthMm',
  headDepth: 'headDepthMm',
  trunkDepth: 'trunkDepthMm',
  upperArm: 'upperArmMm',
  forearm: 'forearmMm',
  hand: 'handMm',
  thigh: 'thighMm',
  shin: 'shinMm',
  foot: 'footMm',
};
/** trunkDepthMm is the belly's girth ÷ π; seen from the side a belly is about 7% shallower (docs/baby-drawings.md). */
export const BELLY_DEPTH = 0.93;

let series = null;
/** Each size as a function of the week. A missing (null) value is read off the line between its neighbouring weeks. */
function sizes() {
  if (series) return series;
  const rows = JSON.parse(readFileSync(SOURCE, 'utf8'))
    .filter((row) => Number.isFinite(row.week))
    .sort((a, b) => a.week - b.week);
  const curveOf = (name, read) => {
    const known = rows.map((row) => [row.week, read(row)]).filter(([, value]) => Number.isFinite(value) && value > 0);
    if (!known.length) throw new Error(`appearance.json has no ${name}`);
    return (week) => over(week, ...known);
  };
  series = { crl: curveOf('crownRumpMm', (row) => row.crownRumpMm) };
  for (const [name, key] of Object.entries(BODY)) series[name] = curveOf(key, (row) => row.body?.[key]);
  return series;
}

/** The week's sizes in mm: crl, headLength, headDepth, trunkDepth, upperArm, forearm, hand, thigh, shin, foot. */
export function params(week) {
  return Object.fromEntries(Object.entries(sizes()).map(([name, at]) => [name, at(week)]));
}

// ---------- what shows when ----------

/**
 * How far each visible change has come by a week, from the `features` and
 * `draw` notes in appearance.json. Mostly 0…1; angles in degrees; face
 * offsets as shares of the head's depth.
 */
export function stages(week) {
  const at = (...points) => over(week, ...points);
  return {
    // The head is bowed forward but lifting (11–14), upright on a clear neck from 15, chin to chest again at term.
    bow: at([11, 38], [12, 35], [13, 32], [14, 29], [15, 25], [18, 22], [30, 22], [36, 25], [40, 27]),
    neck: at([11, 0.21], [20, 0.22], [30, 0.235], [38, 0.25]),
    nape: at([11, 0.06], [15, 0.1], [30, 0.1], [38, 0.08]),
    // A high, rounded forehead over a small face; the face is close to its newborn look by week 24.
    eyeLevel: at([11, 0.635], [14, 0.62], [24, 0.605], [40, 0.6]),
    forehead: at([11, -0.385], [16, -0.395], [24, -0.4]),
    bridge: at([11, 0.05], [24, 0.045]),
    // "A small flat nose" (11–12); nose and lips fully formed by 13; a short chin that stays small and set back.
    nose: at([11, 0.024], [12, 0.028], [13, 0.037], [16, 0.042], [24, 0.047]),
    noseBase: at([11, -0.012], [24, -0.02]),
    lip: at([11, -0.004], [13, -0.006], [24, -0.008]),
    chin: at([11, -0.075], [14, -0.066], [20, -0.056], [30, -0.048], [40, -0.045]),
    // Ears low by the angle of the jaw (11–14), shifting up (15–17), in place from 18.
    earUp: at([14, 0], [15, 0.4], [16, 0.7], [17, 0.88], [18, 1]),
    earSize: at([11, 0.2], [15, 0.25], [20, 0.28], [40, 0.3]),
    // Eyes toward the sides of the face (11), moving to the front (12–14), on the front from 15.
    eyeFront: at([11, 0], [12, 0.25], [14, 0.6], [15, 1]),
    // Thin, translucent skin: the eye shows faintly through its fused lid in the early weeks.
    sheer: at([11, 1], [15, 0.8], [19, 0.45], [23, 0.15], [26, 0]),
    // Eyebrows and eyelashes appear at 22 and are well formed by 26; the lash line may be a little clearer from 28.
    brows: at([21, 0], [22, 0.4], [26, 1]),
    lashes: at([21, 0], [22, 0.35], [26, 0.8], [28, 1]),
    // Scalp hair grows from 28, short at 30, visible at 32, thicker from 37, thick at 40.
    hair: at([27, 0], [28, 0.2], [30, 0.35], [32, 0.5], [34, 0.62], [37, 0.8], [38, 0.9], [40, 1]),
    // First cheek fat at 16; the face rounds from 29; full cheeks by 37.
    cheek: at([15, 0], [16, 0.15], [28, 0.2], [29, 0.3], [30, 0.4], [31, 0.55], [33, 0.7], [35, 0.85], [37, 1]),
    // Limbs thin until 27, beginning to fill out at 28–30, rounded from 31–32, plump by 36–37.
    limbFat: at([17, 0], [18, 0.06], [25, 0.1], [28, 0.2], [29, 0.27], [30, 0.36], [31, 0.5], [32, 0.62], [33, 0.7], [35, 0.85], [36, 0.92], [37, 1]),
    bellyFat: at([27, 0], [28, 0.2], [29, 0.3], [31, 0.55], [33, 0.75], [36, 1]),
    // Lean and a little wrinkled at 23–27, easing from 28, mostly smooth at 32, gone by 35.
    wrinkles: at([22, 0], [23, 0.8], [24, 1], [27, 1], [28, 0.75], [29, 0.55], [30, 0.4], [31, 0.28], [32, 0.12], [34, 0.04], [35, 0]),
    // The soft fat creases of a term baby (not before 36).
    folds: at([35, 0], [36, 0.3], [38, 0.7], [39, 1]),
    // A slight thickening where the cord leaves the belly at week 11 only.
    cordBase: at([11, 1], [12, 0]),
    // The cord's thickness is not in the reference: generic and slim.
    cord: at([11, 0.029], [14, 0.026], [20, 0.0235], [30, 0.0225], [40, 0.021]),
    // Fingernails show from 23 (short), reach the tips at 34; toenails show from 32, reach the tips at 38.
    fingernails: at([22, 0], [23, 0.5], [34, 1]),
    toenails: at([31, 0], [32, 0.5], [38, 1]),
    // The pose: upper arm along the chest, thigh up over the belly, knee folded.
    armDir: at([11, 163], [14, 169], [20, 173]),
    kneeFold: at([11, 44], [14, 38], [20, 35]),
  };
}

// ---------- the figure ----------

/** A capsule in the figure's own coordinates (same shape as soft.mjs's cap). */
const part = (a, ra, b = a, rb = ra) => ({ a, ra, b, rb });
/** A chain of capsules through points. */
const links = (points, radii) => points.slice(1).map((pt, i) => part(points[i], Array.isArray(radii) ? radii[i] : radii, pt, Array.isArray(radii) ? radii[i + 1] : radii));

/** The highest point of some parts above x (or null if none is there). */
function topAt(parts, x) {
  let top = null;
  for (const { a, ra, b, rb } of parts) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const r = lerp(ra, rb, t);
      const dx = x - lerp(a[0], b[0], t);
      if (Math.abs(dx) > r) continue;
      const y = lerp(a[1], b[1], t) + Math.sqrt(r * r - dx * dx);
      if (top === null || y > top) top = y;
    }
  }
  return top;
}

/**
 * The head in its own frame: u toward the face, s toward the crown (0 at the
 * crown, so the chin is at −headLength). The skull is three rounded masses;
 * the face is a drawn profile (forehead, nose, lips, chin), turned into a
 * string of small beads just inside that line, so the silhouette is exactly
 * the profile.
 */
function headShape(p, st) {
  const D = p.headDepth;
  const H = p.headLength;
  const k = D / 0.99;
  const dome = { c: [-0.02 * k, -0.43 * k], r: 0.43 * k };
  const occiput = { c: [-0.095 * k, -0.475 * k], r: 0.4 * k };
  const brow = { c: [0.12 * k, st.forehead * k], r: 0.37 * k };
  const sEye = -st.eyeLevel * H;
  /** Face height: eye level (the bridge of the nose) down to the chin. */
  const FH = H + sEye;
  const uBrow = brow.c[0] + brow.r;
  const sBrow = brow.c[1];
  const uN = uBrow - st.bridge * D;
  const x = (f) => uN + f * D;
  const y = (f) => sEye - f * FH;
  const onBrow = (a) => add(brow.c, mul(unit(a), brow.r));
  const noseR = 0.075 * FH;
  const chinR = 0.12 * FH;
  const sTip = y(0.36);
  const marks = {
    nasion: [uN, sEye],
    noseTip: [x(st.nose), sTip],
    subnasale: [x(st.noseBase), y(0.47)],
    upperLip: [x(st.lip), y(0.575)],
    stomion: [x(st.lip - 0.022), y(0.645)],
    lowerLip: [x(st.lip - 0.012), y(0.715)],
    sulcus: [x(Math.min(st.lip - 0.012, st.chin) - 0.012), y(0.79)],
    pogonion: [x(st.chin), y(0.885)],
    menton: [x(st.chin) - 0.85 * chinR, -H],
  };
  const profile = [
    onBrow(42),
    onBrow(20),
    onBrow(0),
    onBrow(-11),
    [uBrow - 0.5 * st.bridge * D, sBrow + 0.62 * (sEye - sBrow)],
    marks.nasion,
    [uN + 0.42 * st.nose * D, y(0.19)],
    [x(st.nose) - 0.2 * noseR, sTip + 0.8 * noseR],
    marks.noseTip,
    [x(st.nose) - 0.5 * noseR, sTip - 0.85 * noseR],
    marks.subnasale,
    marks.upperLip,
    marks.stomion,
    marks.lowerLip,
    marks.sulcus,
    marks.pogonion,
    marks.menton,
    [x(st.chin) - 2.6 * chinR, -H + (0.035 - 0.05 * st.cheek) * FH],
    [0.14 * D, -H + 0.15 * FH],
  ];
  const rb = 0.05 * FH;
  const line = smoothPath(profile, (i) => rb * (i < 4 ? 2.6 : i >= 16 ? 2 : 0.75));
  const beads = line.map((pt, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const l = dist(a, b) || 1;
    return [pt[0] + ((b[1] - a[1]) / l) * rb, pt[1] - ((b[0] - a[0]) / l) * rb];
  });
  const anchor = [uN - 0.42 * FH, y(0.52)];
  const jawR = 0.17 * FH;
  const jowlR = lerp(0.22, 0.3, st.cheek) * FH;
  const skull = [part(dome.c, dome.r, brow.c, brow.r), part(dome.c, dome.r, occiput.c, occiput.r)];
  const face = [
    ...links(beads, rb),
    ...beads.filter((_, i) => i % 2 === 0).map((bead) => part(bead, rb, anchor, 0.3 * FH)),
    part(anchor, 0.3 * FH, [0.05 * D, -0.6 * H], 0.3 * D),
    part([x(st.chin) - chinR - 0.12 * FH, -H + 0.05 * FH + jawR], jawR, [0.05 * D, -H + 0.36 * FH], jawR),
    part([x(st.chin) - 0.3 * FH, -H + 0.34 * FH], jowlR),
  ];
  // The ear: low by the angle of the jaw at first, on the side of the head from week 18.
  const earLength = st.earSize * D;
  const earAt = [lerp(0.0, -0.07, st.earUp) * D, lerp(y(0.62), y(0.15), st.earUp)];
  const earAxis = [-0.2, 0.98];
  const ear = [part(add(earAt, mul(earAxis, 0.22 * earLength)), 0.27 * earLength, add(earAt, mul(earAxis, -0.3 * earLength)), 0.18 * earLength)];
  // The closed eye: toward the side of the face at first (so seen more fully from the side), on the front from week 15.
  const eyeSize = lerp(0.14, 0.105, st.eyeFront) * D;
  const eyeAt = [uN - lerp(0.2, 0.135, st.eyeFront) * D, sEye - 0.02 * FH];
  return { D, H, FH, sEye, uN, uBrow, sBrow, noseR, chinR, rb, skull, face, ear, earAt, earAxis, earLength, eyeAt, eyeSize, marks, profile: line, dome, occiput, brow, x, y };
}

/** A leg from the hip: thigh at `theta` degrees above the palm, knee folded to `fold` degrees between thigh and shin. */
function leg(p, st, hip, theta, fold, dorsi) {
  const fat = st.limbFat;
  const knee = push(hip, theta, p.thigh);
  const shinDir = theta + 180 - fold;
  const ankle = push(knee, shinDir, p.shin);
  const rHip = p.thigh * lerp(0.235, 0.28, fat);
  const rKnee = p.thigh * lerp(0.16, 0.19, fat);
  const rCalf = p.shin * lerp(0.15, 0.185, fat);
  const rAnkle = p.shin * lerp(0.1, 0.122, fat);
  const thigh = links([hip, between(hip, knee, 0.55), knee], [rHip, lerp(rHip, rKnee, 0.42), rKnee]);
  const shin = links([knee, between(knee, ankle, 0.38), ankle], [rKnee * 0.94, rCalf, rAnkle]);

  // The foot, seen a little from above so that the toes show in a row: heel, arch, ball, then five toes.
  const fl = p.foot;
  const footDir = shinDir - 90 - dorsi;
  const e = unit(footDir);
  const sole = left(e);
  const at = (alongE, toSole) => add(ankle, add(mul(e, alongE * fl), mul(sole, toSole * fl)));
  const heel = at(-0.125, 0.07);
  const arch = at(0.2, 0.04);
  const ball = at(0.5, 0.0);
  const rHeel = 0.155 * fl;
  const foot = [part(ankle, rAnkle, heel, rHeel), part(heel, rHeel, arch, 0.15 * fl), part(arch, 0.15 * fl, ball, 0.15 * fl)];
  // Big toe first (farthest from us), little toe last. [across the foot, reach from the ankle, half-thickness]
  const toes = [
    [-0.1, 0.72, 0.064],
    [-0.035, 0.708, 0.048],
    [0.022, 0.688, 0.045],
    [0.074, 0.662, 0.042],
    [0.12, 0.63, 0.04],
  ].map(([across, reach, r]) => [part(at(0.55, across * 0.92), r * fl, at(reach - r, across * 1.05), r * fl)]);
  return { hip, knee, ankle, heel, ball, theta, fold, shinDir, footDir, e, sole, at, rHip, rKnee, rCalf, rAnkle, rHeel, thigh, shin, foot, toes, fl };
}

/** Folds a leg as far up over the belly as `theta` allows while its foot stays right of `minX`. */
function tuckedLeg(p, st, hip, theta, fold, dorsi, minX) {
  const reach = (t) => {
    const l = leg(p, st, hip, t, fold, dorsi);
    return bounds([...l.foot, ...l.toes.flat(), ...l.shin]).minX;
  };
  if (reach(theta) >= minX) return leg(p, st, hip, theta, fold, dorsi);
  let lo = 5;
  let hi = theta;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (reach(mid) >= minX) lo = mid;
    else hi = mid;
  }
  return leg(p, st, hip, lo, fold, dorsi);
}

const legParts = (l) => [...l.thigh, ...l.shin, ...l.foot, ...l.toes.flat()];

/** How far a point lies outside a capsule (negative inside). */
function outside(pt, { a, ra, b, rb }) {
  const ab = sub(b, a);
  const l2 = ab[0] * ab[0] + ab[1] * ab[1];
  const t = l2 > 0 ? clamp(((pt[0] - a[0]) * ab[0] + (pt[1] - a[1]) * ab[1]) / l2) : 0;
  return dist(pt, between(a, b, t)) - lerp(ra, rb, t);
}

/**
 * The crease where two segments of a folded limb press together: from just
 * inside the joint out to where their outlines part. `a` and `b` are the two
 * chains of capsules leading away from the joint; `dirA` and `dirB` their
 * headings, with b counter-clockwise of a.
 */
function crease(joint, rJoint, a, dirA, lenA, b, dirB) {
  const edge = (t) => {
    const on = push(joint, dirA, t);
    let r = a[a.length - 1].rb;
    let run = 0;
    for (const q of a) {
      const l = dist(q.a, q.b);
      if (t <= run + l) {
        r = lerp(q.ra, q.rb, clamp((t - run) / l));
        break;
      }
      run += l;
    }
    return add(on, mul(left(unit(dirA)), r));
  };
  let end = edge(lenA);
  for (let i = 1; i <= 60; i++) {
    const pt = edge((lenA * i) / 60);
    if (Math.min(...b.map((q) => outside(pt, q))) > 0) {
      end = pt;
      break;
    }
  }
  const start = push(joint, (dirA + dirB) / 2, rJoint * 1.15);
  return [start, between(start, end, 0.35), between(start, end, 0.7), end];
}

function build(week) {
  const p = params(week);
  const st = stages(week);
  const L = p.crl;

  // ----- The head: tipped forward by its bow, resting on the back of the skull, crown at the right edge. -----
  const hs = headShape(p, st);
  const { D } = hs;
  const up = unit(st.bow);
  const fwd = left(up);
  const tip = ([u, s]) => [u * fwd[0] + s * up[0], u * fwd[1] + s * up[1]];
  const tipped = [...hs.skull, ...hs.face].map((q) => part(tip(q.a), q.ra, tip(q.b), q.rb));
  const hb = bounds(tipped);
  const crown = [L - hb.maxX, -hb.minY];
  const inHead = (pt) => add(crown, tip(pt));
  const place = (q) => part(inHead(q.a), q.ra, inHead(q.b), q.rb);
  const skull = hs.skull.map(place);
  const face = hs.face.map(place);
  const ear = hs.ear.map(place);
  const menton = inHead(hs.marks.menton);
  const chinFront = inHead(hs.marks.pogonion);

  // ----- The trunk: bottom, belly, chest and shoulders on a gently rounded back, and a short neck. -----
  const td = p.trunkDepth * BELLY_DEPTH;
  const rB = 0.43 * td;
  const rA = 0.5 * td;
  const rC = 0.455 * td;
  const rU = 0.34 * td;
  const xB = rB;
  const xU = menton[0] - 0.25 * rU;
  const bottom = [xB, rB + 0.13 * td];
  const belly = [lerp(xB, xU, 0.4), rA];
  const chest = [lerp(xB, xU, 0.74), rC];
  const shoulders = [xU, rU + 0.07 * td];
  const neckR = st.neck * D;
  const occ = inHead(hs.occiput.c);
  const nape = [occ[0] - 0.6 * hs.occiput.r, neckR + st.nape * D];
  const trunk = links([bottom, belly, chest, shoulders], [rB, rA, rC, rU]);
  const neck = [part(shoulders, rU, nape, neckR)];
  const body = [...trunk, ...neck];

  // ----- The near arm: upper arm along the chest, forearm folded back up, the hand at the chin. -----
  const fat = st.limbFat;
  const shoulder = add(shoulders, [-0.45 * rU, 0.22 * rU]);
  const rShoulder = p.upperArm * lerp(0.19, 0.235, fat);
  const rElbow = p.upperArm * lerp(0.15, 0.19, fat);
  const rFore = p.forearm * lerp(0.185, 0.23, fat);
  const rWrist = p.forearm * lerp(0.14, 0.175, fat);
  const hl = p.hand;
  const elbow = push(shoulder, st.armDir, p.upperArm);
  const fingertip = add(chinFront, [-0.026 * L, -0.012 * L]);
  // Aim the forearm so the fingertips can arrive at the chin, but never fold the elbow tighter than it goes.
  const reach = 0.8 * hl;
  const toTip = heading(elbow, fingertip);
  const dTip = dist(elbow, fingertip);
  const swing = dTip >= p.forearm + reach ? 0 : deg(Math.acos(clamp((p.forearm ** 2 + dTip ** 2 - reach ** 2) / (2 * p.forearm * dTip), -1, 1)));
  const tightest = 30;
  const foreDir = Math.max(st.armDir - 180 + tightest, toTip - swing);
  const wrist = push(elbow, foreDir, p.forearm);
  const handDir = clamp(heading(wrist, fingertip), foreDir - 32, foreDir + 28);
  /** Fingers curl more when the chin is nearer than the open hand is long. */
  const curl = clamp(1.6 - dist(wrist, fingertip) / reach, 0.6, 1.5);
  const upperArm = links([shoulder, elbow], [rShoulder, rElbow]);
  const forearm = links([elbow, between(elbow, wrist, 0.3), wrist], [rElbow, rFore, rWrist]);
  // The hand from its back: palm, four fingers side by side (little finger uppermost), thumb below.
  const h = unit(handDir);
  const n = left(h);
  const onHand = (alongH, across) => add(wrist, add(mul(h, alongH * hl), mul(n, across * hl)));
  const palm = [part(onHand(0.06, 0), Math.max(rWrist, 0.17 * hl), onHand(0.34, 0), 0.22 * hl)];
  const fingers = [
    // across, length (knuckle to tip), half-thickness, curl at the knuckle, then at the middle joint (degrees)
    [0.148, 0.35, 0.049, 12, 26],
    [0.052, 0.45, 0.054, 9, 23],
    [-0.048, 0.5, 0.056, 6, 20],
    [-0.146, 0.45, 0.054, 3, 18],
  ].map(([across, length, r, curl1, curl2]) => {
    const knuckle = onHand(0.5, across);
    const first = (length - r) * 0.46 * hl;
    const second = (length - r) * 0.54 * hl;
    const middle = push(knuckle, handDir - curl1 * curl, first);
    const end = push(middle, handDir - (curl1 + curl2) * curl, second);
    return links([onHand(0.4, across * 0.92), knuckle, middle, end], [r * hl, r * hl, r * hl * 0.95, r * hl * 0.86]);
  });
  const thumbBase = onHand(0.17, -0.16);
  const thumbMid = push(thumbBase, handDir - 34, 0.2 * hl);
  const thumb = links([thumbBase, thumbMid, push(thumbMid, handDir - 16, 0.15 * hl)], [0.08 * hl, 0.068 * hl, 0.058 * hl]);

  // ----- The legs: thigh up over the belly, shin folded back, foot by the bottom. -----
  const hip = add(bottom, [0.02 * rB, 0.08 * rB]);
  const margin = 0.012 * L;
  const nearLeg = tuckedLeg(p, st, hip, 52, st.kneeFold, 24, margin);
  // The far leg lies hidden behind the near one, knees together; only its foot shows, fanned a little to one side.
  const farLeg = leg(p, st, add(hip, [0.004 * L, 0.004 * L]), nearLeg.theta, st.kneeFold, 46);
  const farFoot = [...farLeg.foot, part(farLeg.at(0.56, -0.07), 0.085 * farLeg.fl, farLeg.at(0.61, 0.07), 0.07 * farLeg.fl)];

  // ----- The cord: out of the middle of the belly, down between thigh and arm, to rest along the palm. -----
  const rc = st.cord * L;
  const kneeEdge = nearLeg.knee[0] + nearLeg.rKnee;
  const armEdge = Math.min(wrist[0] - rWrist, elbow[0] + 0.6 * (wrist[0] - elbow[0]));
  const navelX = clamp(lerp(kneeEdge, armEdge, 0.68), belly[0], chest[0]);
  const navel = [navelX, (topAt(trunk, navelX) ?? td) - 0.35 * rc];
  const thighEdge = add(between(nearLeg.hip, nearLeg.knee, 0.42), mul(unit(nearLeg.theta - 90), lerp(nearLeg.rHip, nearLeg.rKnee, 0.42)));
  const gap = between(thighEdge, add(elbow, [-rElbow, 0]), 0.5);
  const restY = rc * 1.08;
  const over0 = add(navel, [-1.7 * rc, 0.35 * rc]);
  const cordPath = [
    navel,
    add(navel, [-0.55 * rc, 0.95 * rc]),
    over0,
    between(over0, gap, 0.5),
    gap,
    [gap[0] - 0.5 * rc, restY + 2.2 * rc],
    [gap[0] + 0.7 * rc, restY + 0.25 * rc],
    [gap[0] + 3.2 * rc, restY],
    [gap[0] + 5.6 * rc, restY + 0.1 * rc],
    [gap[0] + 7.4 * rc, restY + 0.9 * rc],
  ];
  const cordLine = smoothPath(cordPath, rc * 0.9);
  let run = 0;
  const cordRadii = cordLine.map((pt, i) => {
    if (i > 0) run += dist(cordLine[i - 1], pt);
    return rc * (1 + 0.3 * st.cordBase * clamp(1 - run / (rc * 5)));
  });
  const cord = links(cordLine, cordRadii);

  const fig = {
    week,
    p,
    st,
    hs,
    skull,
    face,
    ear,
    trunk,
    neck,
    body,
    upperArm,
    forearm,
    palm,
    fingers,
    thumb,
    nearLeg,
    farFoot,
    cord,
    cordLine,
    rc,
    kneeCrease: crease(nearLeg.knee, nearLeg.rKnee, nearLeg.shin, nearLeg.shinDir, p.shin, nearLeg.thigh.slice().reverse().map((q) => part(q.b, q.rb, q.a, q.ra)), nearLeg.theta + 180),
    elbowCrease: crease(elbow, rElbow, upperArm.slice().reverse().map((q) => part(q.b, q.rb, q.a, q.ra)), st.armDir + 180, p.upperArm, forearm, foreDir),
    marks: { crown, up, fwd, inHead, menton, chinFront, shoulder, elbow, wrist, rShoulder, rElbow, rFore, rWrist, foreDir, handDir, onHand, hip, td, bottom, belly, chest, shoulders, rB, rA, rC, rU, navel, nape, neckR },
  };
  fig.skinParts = [...skull, ...face, ...body, ...upperArm, ...forearm, ...palm, ...fingers.flat(), ...thumb, ...legParts(nearLeg), ...farFoot];
  const all = bounds([...fig.skinParts, ...cord]);
  fig.min = [all.minX, all.minY];
  fig.box = { w: all.maxX - all.minX, h: all.maxY - all.minY };
  return fig;
}

const figures = new Map();
/** The week's figure (built once): capsules and landmarks in mm, x from the rump toward the crown, y up from the palm. */
export function figure(week) {
  if (!figures.has(week)) figures.set(week, build(week));
  return figures.get(week);
}

export function box(week) {
  return { ...figure(week).box };
}

/** The figure's sizes read back off its geometry (mm), to check against appearance.json. */
export function measure(week) {
  const fig = figure(week);
  const { hs, marks: m, nearLeg } = fig;
  const core = bounds([...fig.skull, ...fig.face, ...fig.body]);
  const headOwn = bounds([...hs.skull, ...hs.face]);
  const middle = fig.fingers[2];
  let hand = dist(m.wrist, middle[1].a);
  for (const q of middle.slice(1)) hand += dist(q.a, q.b);
  hand += middle[middle.length - 1].rb;
  const along = legParts(nearLeg)
    .slice(nearLeg.thigh.length + nearLeg.shin.length)
    .flatMap((q) => [
      [q.a, q.ra],
      [q.b, q.rb],
    ])
    .map(([pt, r]) => {
      const d = (pt[0] - nearLeg.ankle[0]) * nearLeg.e[0] + (pt[1] - nearLeg.ankle[1]) * nearLeg.e[1];
      return [d - r, d + r];
    });
  return {
    crownRump: core.maxX - core.minX,
    boxWidth: fig.box.w,
    boxHeight: fig.box.h,
    headLength: -headOwn.minY,
    headDepth: headOwn.maxX - headOwn.minX,
    bellyDepth: 2 * m.rA,
    upperArm: dist(m.shoulder, m.elbow),
    forearm: dist(m.elbow, m.wrist),
    hand,
    thigh: dist(nearLeg.hip, nearLeg.knee),
    shin: dist(nearLeg.knee, nearLeg.ankle),
    foot: Math.max(...along.map((v) => v[1])) - Math.min(...along.map((v) => v[0])),
  };
}

// ---------- drawing ----------

/** The cord: soft grey-blue, with the rose and blue of its vessels winding round it. */
const ROPE = { base: '#D6DAE9', light: '#F5F6FB', shade: '#AFB3CD', line: '#8F90AE', rose: '#E2AEB8', blue: '#A3ACCD' };

export function draw(art, { week, cx, cy, tone = 'medium' }) {
  const fig = figure(week);
  const { p, st, hs, marks: m } = fig;
  const L = p.crl;
  const skin = skinFor(week, tone);
  // Figure coordinates → the page: the box is centred on (cx, cy), y flips.
  const ox = cx - fig.box.w / 2 - fig.min[0];
  const oy = cy + fig.box.h / 2 + fig.min[1];
  const P = (pt) => [ox + pt[0], oy - pt[1]];
  const T = (q) => cap(P(q.a), q.ra, P(q.b), q.rb);
  const Ts = (parts) => parts.map(T);
  /** A point given in the head's own frame, on the page. */
  const PH = (pt) => P(m.inHead(pt));
  const px = (mm) => mm / art.u(1);

  // Small figures get a finer line, so week 11 is not all outline.
  const widthPx = lerp(1.2, 2.1, clamp((px(L) - 60) / 110));
  const soft = new Soft(art, skin, { widthPx });
  /** A line weight (as a multiple of the outline) that suits a part this many mm across. */
  const fine = (mm) => clamp(px(mm) / 14, 0.42, 1);
  /** Shading scaled to a form about `t` mm thick. */
  const lit = (t, glow = 0.5) => ({ dx: -0.085 * t, dy: -0.13 * t, blur: Math.max(0.05, 0.09 * t), shrink: 0.17 * t, glow });
  /** Detail lines thin out on small heads. */
  const detail = clamp(px(hs.D) / 80, 0.4, 1);
  const deep = mix(skin.shade, skin.line, 0.3);

  const skull = Ts(fig.skull);
  const face = Ts(fig.face);
  const trunk = Ts(fig.body);
  const head = [...skull, ...face];
  const torso = [...trunk, ...head];
  const ear = Ts(fig.ear);
  const upperArm = Ts(fig.upperArm);
  const forearm = Ts(fig.forearm);
  const palm = Ts(fig.palm);
  const fingers = fig.fingers.map(Ts);
  const thumb = Ts(fig.thumb);
  const armAll = [...upperArm, ...forearm, ...palm];
  const near = { thigh: Ts(fig.nearLeg.thigh), shin: Ts(fig.nearLeg.shin), foot: Ts(fig.nearLeg.foot), toes: fig.nearLeg.toes.map(Ts) };
  const nearLeg = [...near.thigh, ...near.shin, ...near.foot];
  const farLeg = Ts(fig.farFoot);
  const cord = Ts(fig.cord);

  const fingerW = fine(p.hand * 0.12) * 0.75;
  const toeW = fine(p.foot * 0.09) * 0.75;

  /** Everything `drawIt` draws is kept inside `parts` (one clip for the lot). */
  const inside = (parts, drawIt) => {
    const start = soft.out.length;
    drawIt();
    const inner = soft.out.splice(start).join('');
    if (inner) soft.raw(`<g clip-path="url(#${soft.clip(union(parts))})">${inner}</g>`);
  };
  /** An airbrushed patch at a point of the figure; `turn` is its long axis's heading in the figure (degrees). */
  const patch = (pt, rx, ry, fill, opacity, blur, turn = 0) => {
    const n = (v) => Number(v.toPrecision(5));
    const [x, y] = P(pt);
    soft.raw(
      `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" opacity="${n(opacity)}" filter="url(#${art.blur(blur)})"${turn ? ` transform="rotate(${n(-turn)} ${n(x)} ${n(y)})"` : ''}/>`,
    );
  };
  /** The same, at a point given in the head's own frame (`turn` relative to the face's forward direction). */
  const facePatch = (pt, rForward, rUp, fill, opacity, blur) => patch(m.inHead(pt), rForward, rUp, fill, opacity, blur, st.bow + 90);
  /**
   * Everything `drawIt` draws fades in softly around a point: where a limb
   * grows out of the body. Nothing shows within `hide` mm of it; all of it beyond `full`.
   */
  const rooted = (pt, hide, full, drawIt) => {
    const start = soft.out.length;
    drawIt();
    const inner = soft.out.splice(start).join('');
    const [x, y] = P(pt);
    const g = art.id('root');
    const mask = art.id('rootm');
    const b = fig.box;
    const frame = `x="${(cx - b.w).toFixed(1)}" y="${(cy - b.h).toFixed(1)}" width="${(b.w * 2).toFixed(1)}" height="${(b.h * 2).toFixed(1)}"`;
    art.defs.push(
      `<radialGradient id="${g}" gradientUnits="userSpaceOnUse" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${full.toFixed(2)}"><stop offset="${(hide / full).toFixed(3)}" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>` +
        `<mask id="${mask}" maskUnits="userSpaceOnUse" ${frame}><rect ${frame} fill="#fff"/><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${full.toFixed(2)}" fill="url(#${g})"/></mask>`,
    );
    soft.raw(`<g mask="url(#${mask})">${inner}</g>`);
  };

  // ----- One outline around the whole figure (finer around fingers and toes). -----
  soft.outline([...torso, ...armAll, ...nearLeg, ...farLeg]);
  soft.outline([...fingers.flat(), ...thumb], fingerW);
  soft.outline(near.toes.flat(), toeW);
  soft.outline(cord, 0.7);

  // ----- The far leg, a little in shadow. -----
  const dim = { ...skin, base: mix(skin.base, skin.shade, 0.5), light: mix(skin.light, skin.base, 0.75), shade: mix(skin.shade, skin.line, 0.2) };
  soft.paint(farLeg, { ...lit(p.foot * 0.3, 0.3), colors: dim });

  // ----- Trunk and head, one form. -----
  const nl = fig.nearLeg;
  soft.overlapLine(torso, farLeg);
  soft.paint(torso, lit(m.td, 0.5));
  inside(torso, () => {
    // Where the limbs lie on the body they shade it, down and to the right.
    const thighMid = between(nl.hip, nl.knee, 0.62);
    patch(push(thighMid, nl.theta - 90, nl.rKnee * 1.25), p.thigh * 0.46, nl.rKnee * 0.62, deep, 0.5, nl.rKnee * 0.3, nl.theta);
    patch(push(between(m.shoulder, m.elbow, 0.55), st.armDir + 90, m.rElbow * 1.1), p.upperArm * 0.5, m.rElbow * 0.5, deep, 0.42, m.rElbow * 0.3, st.armDir);
    patch(push(between(m.elbow, m.wrist, 0.5), m.foreDir - 90, m.rFore * 1.1), p.forearm * 0.5, m.rFore * 0.5, deep, 0.4, m.rFore * 0.3, m.foreDir);
    // Under the chin, and the hollow of the neck.
    patch(add(m.menton, [0.035 * L, -0.03 * L]), 0.06 * L, 0.035 * L, deep, 0.4, 0.014 * L, st.bow - 60);
    // The back rests on the palm; the belly catches the light.
    patch([m.belly[0], 0], m.td * 1.1, m.td * 0.16, skin.shade, 0.55, m.td * 0.08);
    patch(add(m.belly, [0.1 * m.td, 0.3 * m.td]), m.td * 0.5, m.td * 0.2, skin.light, 0.4, m.td * 0.1);
  });

  // ----- The head. -----
  const mk = hs.marks;
  const hairColor = mix(skin.line, INK, 0.55);
  if (st.hair > 0) {
    // A soft cap of short hair: from above the forehead, over the ear and round to the nape.
    const D = hs.D;
    const hairline = [[0.41, -0.16], [0.37, -0.27], [0.29, -0.39], [0.16, -0.47], [-0.06, -0.49], [-0.24, -0.6], [-0.32, -0.75], [-0.36, -0.92]].map(([u, v]) => [u * D, v * D]);
    const round = [[-0.8, -0.92], [-0.8, 0.3], [0.41, 0.3]].map(([u, v]) => PH([u * D, v * D]).map((c) => c.toFixed(2)).join(' '));
    const whorl = [-0.3 * D, -0.15 * D];
    inside(head, () => {
      soft.raw(`<path d="${curve(hairline.map(PH))} L ${round.join(' L ')} Z" fill="${hairColor}" opacity="${(0.12 + 0.26 * st.hair).toFixed(3)}" filter="url(#${art.blur(0.04 * D)})"/>`);
      const strand = (from, to, bend) => {
        const mid = add(between(from, to, 0.5), mul(left(sub(to, from)), bend));
        soft.line(curve([from, mid, to].map(PH)), 0.7 * detail, 0.14 + 0.2 * st.hair, hairColor);
      };
      hairline.slice(0, -1).forEach((pt, i) => {
        const next = hairline[i + 1];
        strand(between(whorl, pt, 0.7), between(whorl, pt, 0.99), 0.12);
        const half = between(pt, next, 0.5);
        strand(between(whorl, half, 0.42), between(whorl, half, 0.8), 0.1);
        if (st.hair > 0.45) strand(between(whorl, pt, 0.18), between(whorl, pt, 0.55), 0.14);
      });
    });
  }
  inside(head, () => {
    // Light on the brow and the crown; warmth in the cheek.
    facePatch([0.31 * hs.D, -0.34 * hs.D], 0.12 * hs.D, 0.16 * hs.D, skin.light, 0.4, 0.06 * hs.D);
    facePatch([hs.uN - 0.2 * hs.D, hs.y(0.6)], 0.115 * hs.D, 0.1 * hs.D, skin.blush, 0.4, 0.045 * hs.D);
    facePatch([hs.uN - 0.17 * hs.D, hs.y(0.52)], 0.07 * hs.D * (0.6 + 0.4 * st.cheek), 0.06 * hs.D, skin.light, 0.25 + 0.3 * st.cheek, 0.035 * hs.D);
    // The eye under its closed lid: a soft dome; early on it shows darker through the thin skin.
    if (st.sheer > 0) facePatch(hs.eyeAt, hs.eyeSize * 0.42, hs.eyeSize * 0.5, '#8D86A6', 0.3 * st.sheer, hs.eyeSize * 0.16);
    facePatch(add(hs.eyeAt, [0, hs.eyeSize * 0.22]), hs.eyeSize * 0.34, hs.eyeSize * 0.42, skin.light, 0.5, hs.eyeSize * 0.14);
    // A little shade under the lower lip and beside the nose.
    facePatch(add(mk.sulcus, [-0.02 * hs.D, 0]), 0.025 * hs.D, 0.02 * hs.D, skin.shade, 0.5, 0.012 * hs.D);
    facePatch(add(mk.noseTip, [-0.07 * hs.D, 0]), 0.03 * hs.D, 0.03 * hs.D, skin.shade, 0.35, 0.015 * hs.D);
  });
  const e0 = hs.eyeAt;
  const es = hs.eyeSize;
  // The lash line of the closed eye, and (from week 22) a faint eyebrow.
  soft.line(curve([[e0[0] + 0.5 * es, e0[1] + 0.03 * es], [e0[0] + 0.2 * es, e0[1] - 0.14 * es], [e0[0] - 0.15 * es, e0[1] - 0.16 * es], [e0[0] - 0.5 * es, e0[1] - 0.02 * es]].map(PH)), 1.15 * detail * (1 + 0.15 * st.lashes), 0.5 + 0.22 * st.lashes);
  if (st.brows > 0) soft.line(curve([[e0[0] + 0.6 * es, e0[1] + 0.6 * es], [e0[0] + 0.1 * es, e0[1] + 0.84 * es], [e0[0] - 0.55 * es, e0[1] + 0.68 * es]].map(PH)), 1.5 * detail, 0.26 * st.brows, hairColor);
  // The mouth: closed, with the faintest upturn. The wing of the nose.
  soft.line(curve([mk.stomion, add(mk.stomion, [-0.035 * hs.D, 0.004 * hs.D]), add(mk.stomion, [-0.062 * hs.D, 0.014 * hs.D])].map(PH)), 1.0 * detail, 0.55);
  soft.line(curve([add(mk.subnasale, [-0.012 * hs.D, 0.018 * hs.FH]), add(mk.noseTip, [-0.052 * hs.D, -0.01 * hs.FH]), add(mk.noseTip, [-0.05 * hs.D, 0.06 * hs.FH])].map(PH)), 0.85 * detail, 0.42);
  // The ear.
  soft.outline(ear, 0.5 * detail + 0.15);
  soft.paint(ear, lit(hs.earLength * 0.5, 0.45));
  const ea = (along, across) => add(hs.earAt, add(mul(hs.earAxis, along * hs.earLength), mul([hs.earAxis[1], -hs.earAxis[0]], across * hs.earLength)));
  soft.line(curve([ea(0.2, 0.1), ea(0.32, -0.02), ea(0.18, -0.14), ea(-0.05, -0.1), ea(-0.2, -0.02)].map(PH)), 0.85 * detail, 0.5);
  inside(ear, () => facePatch(ea(0.02, 0.02), 0.12 * hs.earLength, 0.2 * hs.earLength, skin.blush, 0.4, 0.05 * hs.earLength));

  // ----- The cord, with its gentle left-handed twist. -----
  soft.overlapLine(cord, torso, 0.7);
  soft.paint(cord, { ...lit(fig.rc * 2, 0.6), colors: ROPE });
  inside(cord, () => {
    const line = fig.cordLine;
    const rc = fig.rc;
    let run = 0;
    let next = rc * 1.6;
    let count = 0;
    for (let i = 1; i < line.length - 1; i++) {
      run += dist(line[i - 1], line[i]);
      if (run < next) continue;
      next += rc * 2.3;
      const t = mul(sub(line[i + 1], line[i - 1]), 1 / (dist(line[i + 1], line[i - 1]) || 1));
      const across = left(t);
      const at = (a, b) => add(line[i], add(mul(across, a * rc), mul(t, b * rc)));
      soft.line(curve([at(-1.1, -0.85), at(-0.45, -0.15), at(0.45, 0.15), at(1.1, 0.85)].map(P)), clamp(px(rc) * 0.42, 0.5, 3.2), 0.7, count % 2 ? ROPE.blue : ROPE.rose);
      count += 1;
    }
  });

  // ----- The near leg, growing out of the hip. -----
  rooted(nl.hip, nl.rHip * 1.25, nl.rHip * 2.05, () => {
    soft.overlapLine(nearLeg, [...torso, ...farLeg, ...cord]);
    soft.paint(nearLeg, lit(p.thigh * 0.42));
  });
  inside(nearLeg, () => {
    // Shade where the calf presses on the thigh; a rosy knee and heel.
    const c = fig.kneeCrease;
    patch(push(between(c[0], c[3], 0.6), nl.theta + 180 - st.kneeFold / 2 - 90, nl.rCalf * 0.3), dist(c[0], c[3]) * 0.55, nl.rCalf * 0.4, deep, 0.4, nl.rCalf * 0.22, nl.theta + 180 - st.kneeFold / 2);
    patch(push(nl.knee, nl.theta + 20, nl.rKnee * 0.3), nl.rKnee * 0.75, nl.rKnee * 0.6, skin.blush, 0.36, nl.rKnee * 0.3);
    patch(nl.heel, nl.rHeel * 0.8, nl.rHeel * 0.8, skin.blush, 0.36, nl.rHeel * 0.35);
  });
  soft.edgeLine(fig.kneeCrease.map(P), { fadeIn: 0.7, scale: 0.5 });
  near.toes.forEach((toe, i) => {
    soft.overlapLine(toe, [...near.toes.slice(0, i).flat(), ...farLeg], toeW);
    soft.paint(toe, lit(p.foot * 0.1, 0.4));
  });
  inside(near.toes.flat(), () => patch(nl.at(0.64, 0.02), 0.16 * nl.fl, 0.06 * nl.fl, skin.blush, 0.4, 0.03 * nl.fl, nl.footDir + 90));

  // ----- The near arm, growing out of the shoulder, and its hand. -----
  soft.overlapLine(thumb, [...torso, ...nearLeg], fingerW);
  soft.paint(thumb, lit(p.hand * 0.14, 0.4));
  rooted(m.shoulder, m.rShoulder * 1.25, m.rShoulder * 2.0, () => {
    soft.overlapLine(armAll, [...torso, ...nearLeg, ...cord, ...thumb]);
    soft.paint(armAll, lit(p.upperArm * 0.36));
  });
  inside(armAll, () => {
    const c = fig.elbowCrease;
    patch(between(c[0], c[3], 0.6), dist(c[0], c[3]) * 0.5, m.rFore * 0.35, deep, 0.34, m.rFore * 0.2, heading(c[0], c[3]));
    patch(push(m.elbow, st.armDir, m.rElbow * 0.25), m.rElbow * 0.7, m.rElbow * 0.6, skin.blush, 0.32, m.rElbow * 0.3);
  });
  soft.edgeLine(fig.elbowCrease.map(P), { fadeIn: 0.7, scale: 0.5 });
  fingers.forEach((finger, i) => {
    soft.overlapLine(finger, [...torso, ...fingers.slice(0, i).flat()], fingerW);
    soft.paint(finger, lit(p.hand * 0.12, 0.4));
  });
  inside(fingers.flat(), () => patch(m.onHand(0.86, -0.02), 0.1 * p.hand, 0.2 * p.hand, skin.blush, 0.36, 0.04 * p.hand, m.handDir));

  // ----- Skin: the soft wrinkles of the lean weeks (23–31), then the fat creases of a term baby (from 36). -----
  /** A short crease across a limb at `at`, starting from its edge on one side: `side` +1 is left of `dir`. */
  const band = (at, dir, r, side, from, to, opacity, widthPx = 0.85) => {
    const across = left(unit(dir));
    const pts = [from, (from + to) / 2, to].map((f, i) => add(at, add(mul(across, side * r * f), mul(unit(dir), (i === 1 ? 0.16 : 0) * r))));
    soft.line(curve(pts.map(P)), widthPx * detail, opacity);
  };
  if (st.wrinkles > 0) {
    const o = 0.34 * st.wrinkles;
    const trunkEase = st.wrinkles * st.wrinkles;
    // Behind the knee and at the ankle, the wrist and the elbow.
    band(between(nl.hip, nl.knee, 0.72), nl.theta, nl.rKnee * 1.1, -1, 0.95, 0.3, o);
    band(between(nl.hip, nl.knee, 0.6), nl.theta, nl.rKnee * 1.2, -1, 0.95, 0.45, o * 0.8);
    band(between(nl.knee, nl.ankle, 0.8), nl.shinDir, nl.rAnkle * 1.1, 1, 0.95, 0.25, o);
    band(between(nl.knee, nl.ankle, 0.68), nl.shinDir, nl.rAnkle * 1.25, 1, 0.95, 0.4, o * 0.8);
    band(between(m.elbow, m.wrist, 0.86), m.foreDir, m.rWrist, -1, 0.95, 0.2, o);
    band(between(m.elbow, m.wrist, 0.72), m.foreDir, m.rWrist * 1.15, -1, 0.95, 0.4, o * 0.8);
    band(between(m.shoulder, m.elbow, 0.75), st.armDir, m.rElbow, 1, 0.95, 0.3, o * 0.8);
    // Loose skin on the flank and at the neck.
    inside(trunk, () => {
      const flank = between(m.belly, m.chest, 0.45);
      soft.line(curve([add(flank, [-0.16 * m.td, -0.22 * m.td]), add(flank, [0, -0.3 * m.td]), add(flank, [0.2 * m.td, -0.26 * m.td])].map(P)), 0.85 * detail, 0.3 * trunkEase);
      soft.line(curve([add(flank, [-0.3 * m.td, -0.33 * m.td]), add(flank, [-0.1 * m.td, -0.4 * m.td]), add(flank, [0.12 * m.td, -0.38 * m.td])].map(P)), 0.8 * detail, 0.24 * trunkEase);
      soft.line(curve([add(m.shoulders, [0.5 * m.rU, 0.55 * m.rU]), add(m.shoulders, [0.72 * m.rU, 0.2 * m.rU]), add(m.shoulders, [0.74 * m.rU, -0.2 * m.rU])].map(P)), 0.85 * detail, o);
    });
  }
  if (st.folds > 0) {
    const o = 0.5 * st.folds;
    // A plump thigh and calf, a bracelet at the wrist and the ankle, a soft fold under the chin.
    band(between(nl.hip, nl.knee, 0.5), nl.theta, lerp(nl.rHip, nl.rKnee, 0.5), -1, 1, 0.1, o, 1);
    band(between(nl.knee, nl.ankle, 0.9), nl.shinDir, nl.rAnkle, 1, 1, -0.2, o, 0.95);
    band(between(m.elbow, m.wrist, 0.94), m.foreDir, m.rWrist, -1, 1, -0.3, o, 0.95);
    band(between(m.shoulder, m.elbow, 0.55), st.armDir, lerp(m.rShoulder, m.rElbow, 0.55), 1, 1, 0.2, o * 0.8, 0.95);
    inside(head, () => soft.line(curve([add(mk.menton, [-0.2 * hs.FH, 0.12 * hs.FH]), add(mk.menton, [-0.5 * hs.FH, 0.06 * hs.FH]), add(mk.menton, [-0.8 * hs.FH, 0.2 * hs.FH])].map(PH)), 0.95 * detail, o));
  }
  // Nails: pale tips on the fingers from week 23 and on the toes from week 32, reaching the ends at 34 and 38.
  if (st.fingernails > 0) {
    const nail = mix(skin.light, '#FFFFFF', 0.45);
    fig.fingers.forEach((finger) => {
      const last = finger[finger.length - 1];
      const dir = heading(last.a, last.b);
      inside([T(last)], () => patch(push(last.b, dir, last.rb * lerp(-0.25, 0.25, st.fingernails)), last.rb * 0.75, last.rb * 0.62, nail, 0.7, last.rb * 0.12, dir));
    });
  }
  if (st.toenails > 0) {
    const nail = mix(skin.light, '#FFFFFF', 0.45);
    fig.nearLeg.toes.forEach(([toe]) => inside([T(toe)], () => patch(push(toe.b, nl.footDir, toe.rb * lerp(-0.2, 0.2, st.toenails)), toe.rb * 0.7, toe.rb * 0.62, nail, 0.65, toe.rb * 0.14, nl.footDir)));
  }

  soft.flush();
}
