// Drawing the way a woodblock is cut: flat colour, a brushed ink line that swells and thins, and patterns cut into the cloth.
import { clamp, hash } from '../util.ts';

/** A point on the way round a shape. A 1 at the end makes it a corner; the rest are smooth. */
export type P = [number, number] | [number, number, 1];
export type Poly = [number, number][];
export const INK = '#2b2433';

/** The smooth line through these points. */
export function bend(pts: P[], closed = true, n = 7): Poly {
  const N = pts.length, out: Poly = [], at = (i: number) => (closed ? pts[(i + N) % N] : pts[clamp(i, 0, N - 1)]);
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), dx = c[0] - b[0], dy = c[1] - b[1];
    const [ux, uy] = b[2] || (!closed && !i) ? [dx, dy] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2], [vx, vy] = c[2] || (!closed && i === N - 2) ? [dx, dy] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2], m = b[2] && c[2] ? 2 : n;
    for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, h = 2 * t3 - 3 * t2 + 1, g = t3 - 2 * t2 + t, q = t3 - t2; out.push([h * b[0] + g * ux + (1 - h) * c[0] + q * vx, h * b[1] + g * uy + (1 - h) * c[1] + q * vy]); }
  }
  if (!closed) { const e = pts[N - 1]; out.push([e[0], e[1]]); }
  return out;
}
export type Cut = 'stripes' | 'checks' | 'dots' | 'waves' | 'hemp' | 'straw' | 'bars';
export type How = { /** Width of the ink line, 0 for none. */ line?: number; ink?: string; /** A pattern cut into it, and its colour. */ cut?: Cut; mark?: string; size?: number; /** Fades into this colour towards the bottom, or the top. */ fade?: string; up?: boolean };

export class Brush {
  c: CanvasRenderingContext2D; private n = 0;
  constructor(c: CanvasRenderingContext2D) { this.c = c; c.lineCap = c.lineJoin = 'round'; }
  private trace(p: Poly, dx = 0, dy = 0): void { const c = this.c; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy))); c.closePath(); }
  /** A line put down with a brush: it swells below and to the right, and tapers where it ends. */
  line(p: Poly, wide: number, ink = INK, closed = false): this {
    const c = this.c, N = p.length, L: Poly = [], R: Poly = [], seed = this.n++; if (N < 2) return this;
    let area = 0; if (closed) for (let i = 0; i < N; i++) { const a = p[i], b = p[(i + 1) % N]; area += a[0] * b[1] - b[0] * a[1]; }
    const way = area < 0 ? -1 : 1;
    for (let i = 0; i < N + (closed ? 1 : 0); i++) {
      const j = i % N, a = closed ? p[(j - 1 + N) % N] : p[Math.max(0, j - 1)], b = closed ? p[(j + 1) % N] : p[Math.min(N - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = ((b[1] - a[1]) / l) * way, ny = (-(b[0] - a[0]) / l) * way, t = i / (N - 1);
      let w = wide * 0.5 * (closed ? 0.62 + 0.55 * Math.max(0, nx * 0.5 + ny * 0.85) : 1); w *= 0.86 + 0.3 * hash((i >> 2) + seed * 13, 3);
      if (!closed) w *= Math.min(1, 0.35 + t * 5, 0.12 + (1 - t) * 3.2);
      L.push([p[j][0] + nx * w, p[j][1] + ny * w]); R.push([p[j][0] - nx * w, p[j][1] - ny * w]);
    }
    c.beginPath(); L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (closed) { c.closePath(); R.reverse().forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); } else R.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath();
    c.fillStyle = ink; c.fill(closed ? 'evenodd' : 'nonzero'); return this;
  }
  stroke(pts: P[], wide: number, ink = INK): this { return this.line(bend(pts, false), wide, ink); }
  /** Flat colour, whatever is cut into it, then the line. */
  shape(pts: P[], colour: string, how: How = {}): this { return this.poly(bend(pts), colour, how); }
  poly(p: Poly, colour: string, { line = 1.5, ink = INK, cut, mark = INK, size = 5, fade, up }: How = {}): this {
    const c = this.c, ys = p.map((q) => q[1]), xs = p.map((q) => q[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
    this.trace(p); if (fade) { const g = c.createLinearGradient(0, up ? y1 : y0, 0, up ? y0 : y1); g.addColorStop(0.15, colour); g.addColorStop(1, fade); c.fillStyle = g; } else c.fillStyle = colour; c.fill();
    if (cut) { c.save(); c.clip(); this.cut(cut, mark, size, x0, y0, x1, y1); c.restore(); }
    return line ? this.line(p, line, ink, true) : this;
  }
  private cut(k: Cut, colour: string, s: number, x0: number, y0: number, x1: number, y1: number): void {
    const c = this.c; c.fillStyle = c.strokeStyle = colour; c.lineWidth = s * 0.2;
    if (k === 'stripes') for (let x = x0; x < x1 + s; x += s) c.fillRect(x, y0, s * 0.36, y1 - y0);
    else if (k === 'bars') for (let y = y0; y < y1 + s; y += s) c.fillRect(x0, y, x1 - x0, s * 0.36);
    else if (k === 'checks') for (let j = 0; y0 + j * s < y1; j++) for (let i = j & 1; x0 + i * s < x1; i += 2) c.fillRect(x0 + i * s, y0 + j * s, s, s);
    else if (k === 'dots') for (let j = 0; y0 + j * s * 0.8 < y1; j++) for (let x = x0 + (j & 1 ? s / 2 : 0); x < x1; x += s) { c.beginPath(); c.arc(x, y0 + j * s * 0.8, s * 0.17, 0, 7); c.fill(); }
    else if (k === 'waves') for (let j = 0; y0 + j * s * 0.5 < y1 + s; j++) for (let x = x0 + (j & 1 ? s : 0); x < x1 + s; x += s * 2) for (const r of [1, 0.6, 0.25]) { c.beginPath(); c.arc(x, y0 + j * s * 0.5 + s * 0.4, s * r, Math.PI, Math.PI * 2); c.stroke(); }
    else if (k === 'hemp') for (let j = 0; y0 + j * s * 1.7 < y1 + s; j++) for (let x = x0 + (j & 1 ? s : 0); x < x1 + s * 2; x += s * 2) for (let a = 0; a < 6; a++) { c.beginPath(); c.moveTo(x, y0 + j * s * 1.7); c.lineTo(x + Math.cos((a * Math.PI) / 3 + 0.52) * s, y0 + j * s * 1.7 + Math.sin((a * Math.PI) / 3 + 0.52) * s); c.stroke(); }
    else for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / (s * s * 0.7); i++) { const x = x0 + hash(i, 1) * (x1 - x0), y = y0 + hash(i, 2) * (y1 - y0), l = s * (0.7 + hash(i, 4)); this.line([[x, y], [x + (hash(i, 5) - 0.5) * s * 0.4, y + l * 0.6], [x + (hash(i, 5) - 0.5) * s * 0.7, y + l]], s * 0.2, colour); }
  }
  /** A round clan crest: a ring with a flower in it. */
  crest(x: number, y: number, r: number, colour: string): this {
    const c = this.c; c.strokeStyle = c.fillStyle = colour; c.lineWidth = r * 0.22; c.beginPath(); c.arc(x, y, r * 0.88, 0, 7); c.stroke();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, r * 0.24, 0, 7); c.fill(); } return this;
  }
  dot(x: number, y: number, r: number, colour: string, line = 0, ry = r): this { return this.shape([[x - r, y], [x, y - ry], [x + r, y], [x, y + ry]], colour, { line }); }
}
/** The same drawing in other colours: whoever's on the other side wears what you wear, dyed. */
export class Dye extends Brush {
  private to: Record<string, string>;
  constructor(c: CanvasRenderingContext2D, to: Record<string, string>) { super(c); this.to = to; }
  private dip(c: string): string { return this.to?.[c] ?? c; }
  line(p: Poly, wide: number, ink = INK, closed = false): this { return super.line(p, wide, this.dip(ink), closed); }
  poly(p: Poly, colour: string, how: How = {}): this { return super.poly(p, this.dip(colour), { ...how, mark: how.mark && this.dip(how.mark), fade: how.fade && this.dip(how.fade) }); }
  crest(x: number, y: number, r: number, colour: string): this { return super.crest(x, y, r, this.dip(colour)); }
}
