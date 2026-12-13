// Soft forms: the airbrushed, clean-lined look used for skin (the hand, and the
// embryo and fetus drawings). A figure is built from tapered capsules on the
// page: two circles and the skin stretched between them. Groups of capsules
// are then drawn as single forms:
//
//   outline(parts)            one clean ink line around everything
//   paint(parts, …)           skin with soft shading: shadow lower right, light upper left
//   overlapLine(near, far)    a line only where a nearer part passes in front of a farther one
//   edgeLine(points, …)       a pen line that swells in from nothing
//   line / blob               creases and airbrushed patches of light, shadow or blush
//
// Units are millimetres; widths given in "px" are display pixels (art.u).
// Nothing here is random, so drawings never change between builds.

import { INK, mix } from './kit.mjs';

// Enough digits for things far smaller than a millimetre (a blastocyst is 0.15 mm).
const f2 = (n) => Number(n.toFixed(4));

/** A tapered capsule on the page: circle (a, ra) joined to circle (b, rb). */
export const cap = (a, ra, b, rb) => ({ a, ra, b, rb });

/** A chain of capsules through points, with a radius at each point. */
export function chain(points, radii) {
  const parts = [];
  for (let i = 0; i < points.length - 1; i++) parts.push(cap(points[i], radii[i], points[i + 1], radii[i + 1]));
  return parts;
}

/** The outline of one capsule as SVG path data (optionally grown and shifted). */
export function hull(part, grow = 0, dx = 0, dy = 0) {
  const ra = Math.max(0.05, part.ra + grow);
  const rb = Math.max(0.05, part.rb + grow);
  const ax = part.a[0] + dx;
  const ay = part.a[1] + dy;
  const bx = part.b[0] + dx;
  const by = part.b[1] + dy;
  const d = Math.hypot(bx - ax, by - ay);
  const circle = (x, y, r) => `M ${f2(x + r)} ${f2(y)} A ${f2(r)} ${f2(r)} 0 1 0 ${f2(x - r)} ${f2(y)} A ${f2(r)} ${f2(r)} 0 1 0 ${f2(x + r)} ${f2(y)} Z`;
  if (d + rb <= ra + 0.01) return circle(ax, ay, ra);
  if (d + ra <= rb + 0.01) return circle(bx, by, rb);
  const ang = Math.atan2(by - ay, bx - ax);
  const phi = Math.acos((ra - rb) / d);
  const pt = (x, y, r, t) => [x + r * Math.cos(t), y + r * Math.sin(t)];
  const a1 = pt(ax, ay, ra, ang + phi);
  const b1 = pt(bx, by, rb, ang + phi);
  const b2 = pt(bx, by, rb, ang - phi);
  const a2 = pt(ax, ay, ra, ang - phi);
  const bigB = 2 * phi > Math.PI ? 1 : 0;
  const bigA = 2 * Math.PI - 2 * phi > Math.PI ? 1 : 0;
  return (
    `M ${f2(a1[0])} ${f2(a1[1])} L ${f2(b1[0])} ${f2(b1[1])} ` +
    `A ${f2(rb)} ${f2(rb)} 0 ${bigB} 0 ${f2(b2[0])} ${f2(b2[1])} ` +
    `L ${f2(a2[0])} ${f2(a2[1])} ` +
    `A ${f2(ra)} ${f2(ra)} 0 ${bigA} 0 ${f2(a1[0])} ${f2(a1[1])} Z`
  );
}

/** Several capsules as one path (filled, it is their union). */
export const union = (parts, grow = 0, dx = 0, dy = 0) => parts.map((p) => hull(p, grow, dx, dy)).join(' ');

/** A smooth open path through page points. */
export function curve(points) {
  if (points.length < 2) return '';
  let d = `M ${f2(points[0][0])} ${f2(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    d += ` C ${f2(p1[0] + (p2[0] - p0[0]) / 6)} ${f2(p1[1] + (p2[1] - p0[1]) / 6)}, ${f2(p2[0] - (p3[0] - p1[0]) / 6)} ${f2(p2[1] - (p3[1] - p1[1]) / 6)}, ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return d;
}

/** The bounding box of a set of capsules. */
export function bounds(parts) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const part of parts) {
    for (const [p, r] of [
      [part.a, part.ra],
      [part.b, part.rb],
    ]) {
      minX = Math.min(minX, p[0] - r);
      maxX = Math.max(maxX, p[0] + r);
      minY = Math.min(minY, p[1] - r);
      maxY = Math.max(maxY, p[1] + r);
    }
  }
  return { minX, maxX, minY, maxY };
}

/**
 * Draws soft forms into `art`. `skin` is { base, light, shade, line, blush? }.
 * Everything is collected and added to the drawing by flush().
 */
export class Soft {
  constructor(art, skin, { widthPx = 2.1 } = {}) {
    this.art = art;
    this.skin = skin;
    this.ink = mix(INK, skin.line, 0.3);
    /** Half the outline's width (mm). */
    this.w = art.u(widthPx / 2);
    /** The outline is a touch heavier on the shadow side. */
    this.heavy = [art.u(0.35), art.u(0.55)];
    this.out = [];
  }

  raw(markup) {
    this.out.push(markup);
    return this;
  }

  clip(d) {
    const id = this.art.id('sc');
    this.art.defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
    return id;
  }

  /** A soft shadow of the whole figure on the paper. */
  paperShadow(parts, opacity = 0.13, wide = false) {
    const u = (px) => this.art.u(px);
    this.out.push(`<path d="${union(parts, 0, u(3), u(6))}" fill="#6B4A36" opacity="${opacity}" filter="url(#${this.art.blur(u(3.5), wide)})"/>`);
    return this;
  }

  /** One ink outline around a group of parts. Draw it before painting them. */
  outline(parts, scale = 1) {
    this.out.push(`<path d="${union(parts, this.w * scale, this.heavy[0], this.heavy[1])}" fill="${this.ink}"/>`);
    return this;
  }

  /**
   * Skin for a group of parts, shaded as one form. dx, dy: how far the light
   * shifts the lit area (mm, up and left are negative); blur: softness (mm);
   * shrink: how much smaller the brightest area is (mm); glow: its strength.
   * Scale all four to the size of what you are drawing (a finger here is
   * about 15 mm thick). wide: the parts run far off the page.
   */
  paint(parts, { dx = -1.6, dy = -2.3, blur = 1.5, shrink = 2.7, glow = 0.55, colors = this.skin, wide = false } = {}) {
    const d = union(parts);
    this.out.push(
      `<g clip-path="url(#${this.clip(d)})">` +
        `<path d="${d}" fill="${colors.shade}"/>` +
        `<path d="${union(parts, Math.min(0.3, blur * 0.2), dx, dy)}" fill="${colors.base}" filter="url(#${this.art.blur(blur, wide)})"/>` +
        `<path d="${union(parts, -shrink, dx * 1.3, dy * 1.3)}" fill="${colors.light}" opacity="${glow}" filter="url(#${this.art.blur(blur * 1.25, wide)})"/>` +
        `</g>`,
    );
    return this;
  }

  /** The outline of nearer parts, drawn only where they pass in front of farther ones. */
  overlapLine(near, far, scale = 1) {
    this.out.push(`<g clip-path="url(#${this.clip(union(far))})"><path d="${union(near, this.w * scale, this.heavy[0], this.heavy[1])}" fill="${this.ink}"/></g>`);
    return this;
  }

  /** A thin line on the skin (a crease, a closed eyelid). `d` is path data. */
  line(d, widthPx = 1, opacity = 0.6, color = this.skin.line) {
    if (d) this.out.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${f2(this.art.u(widthPx))}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`);
    return this;
  }

  /** A pen line through points that swells in from nothing over its first part, in outline ink. */
  edgeLine(points, { fadeIn = 0.45, scale = 1, color = this.ink } = {}) {
    if (points.length < 2) return this;
    let total = 0;
    const lengths = points.map((pt, i) => (i === 0 ? 0 : (total += Math.hypot(pt[0] - points[i - 1][0], pt[1] - points[i - 1][1]))));
    const upper = [];
    const lower = [];
    points.forEach((pt, i) => {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const dl = Math.hypot(dx, dy) || 1;
      const half = this.w * scale * Math.min(1, fadeIn > 0 ? lengths[i] / total / fadeIn : 1) ** 1.3;
      upper.push([pt[0] + (dy / dl) * half, pt[1] - (dx / dl) * half]);
      lower.push([pt[0] - (dy / dl) * half, pt[1] + (dx / dl) * half]);
    });
    this.out.push(`<path d="${curve(upper)} L ${lower.reverse().map((pt) => `${f2(pt[0])} ${f2(pt[1])}`).join(' L ')} Z" fill="${color}"/>`);
    return this;
  }

  /** An airbrushed patch (light, shadow or blush), optionally kept inside some parts. */
  blob(x, y, rx, ry, fill, opacity, blur, within = null) {
    const n = (v) => Number(v.toPrecision(5));
    const ellipse = `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" opacity="${opacity}" filter="url(#${this.art.blur(blur)})"/>`;
    this.out.push(within ? `<g clip-path="url(#${this.clip(union(within))})">${ellipse}</g>` : ellipse);
    return this;
  }

  /** A flat shape (path data) with an optional thin line around it: a nail, an eyelid, a cord. */
  shape(d, fill, { stroke = null, widthPx = 0.9, opacity = 1 } = {}) {
    this.out.push(
      `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${f2(this.art.u(widthPx))}" stroke-linejoin="round"` : ''}${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`,
    );
    return this;
  }

  /** Adds everything drawn so far to the picture (in the calm layer underneath when `under`). */
  flush(under = false) {
    const markup = this.out.join('');
    this.out = [];
    if (under) this.art.under(() => this.art.raw(markup));
    else this.art.raw(markup);
    return this;
  }
}
