// Small round figures built from simple shapes. x is right, y up, z forward; metres.
import { type PropKind, deck, span } from '../land.ts';
import type { Kind } from '../units.ts';

type V = [number, number, number];
/** Parts the shader moves: legs, the weapon, the flag on the back, a horse's four legs, leaves. */
export const PART = { body: 0, legL: 1, legR: 2, arm: 3, flag: 4, h1: 5, h2: 6, h3: 7, h4: 8, leaf: 9 };
/** Colours that change with the army are written as words; `glow:#hex` shines at night. */
export const CLAN = 'clan', CLAN_D = 'clanD', CLAN_L = 'clanL';
const FLOATS = 14;

export class Mesh {
  data: number[] = [];
  /** Fewer corners, for men seen from far away. */
  private low: boolean;
  constructor(low = false) { this.low = low; }
  get count(): number { return this.data.length / FLOATS; }
  private v(p: V, n: V, o: V, c: string, part: number): void {
    const glow = c.startsWith('glow:'), hex = glow ? c.slice(5) : c[0] === '#' ? c : '#ffffff', i = parseInt(hex.slice(1), 16);
    this.data.push(...p, ...n, ...o, (i >> 16) / 255, ((i >> 8) & 255) / 255, (i & 255) / 255, glow ? 4 : c === CLAN ? 1 : c === CLAN_D ? 2 : c === CLAN_L ? 3 : 0, part);
  }
  private quad(a: V, b: V, c: V, d: V, n: [V, V, V, V], o: [V, V, V, V], col: string, part: number): void {
    const p = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(p[i], n[i], o[i], col, part);
  }
  box(part: number, col: string, c: V, s: V, top = 1): this {
    const [x, y, z] = [s[0] / 2, s[1] / 2, s[2] / 2], q = Math.SQRT1_2 * 0.8;
    const P = (i: number, j: number, k: number): V => [c[0] + i * x * (j > 0 ? top : 1), c[1] + j * y, c[2] + k * z * (j > 0 ? top : 1)];
    const face = (n: V, a: V, b: V, d: V, e: V) => this.quad(P(...a), P(...b), P(...d), P(...e), [n, n, n, n], [a, b, d, e].map((v) => v.map((k) => k * q) as V) as [V, V, V, V], col, part);
    face([1, 0, 0], [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]); face([-1, 0, 0], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]);
    face([0, 1, 0], [-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]); face([0, -1, 0], [-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]);
    face([0, 0, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]); face([0, 0, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]);
    return this;
  }
  /** An upright round (or n-sided) shape that may narrow: hats, skirts, trunks, roofs. */
  pillar(part: number, col: string, x: number, z: number, y0: number, y1: number, r0: number | [number, number], r1: number | [number, number], n = 7, turned = 0): this {
    if (this.low && n > 4) n = Math.max(4, Math.round(n * 0.62));
    const [ax, az] = typeof r0 === 'number' ? [r0, r0] : r0, [bx, bz] = typeof r1 === 'number' ? [r1, r1] : r1, k = (ax - bx) / (y1 - y0 || 1), hard = n === 4;
    const at = (a: number, top: boolean): V => [x + Math.cos(a) * (top ? bx : ax), top ? y1 : y0, z + Math.sin(a) * (top ? bz : az)];
    const nor = (a: number): V => { const v: V = [Math.cos(a), k, Math.sin(a)], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
    const out = (a: number, top: boolean): V => { const v: V = [Math.cos(a), top ? 0.6 : -0.6, Math.sin(a)], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + turned, b = ((i + 1) / n) * Math.PI * 2 + turned, m = (a + b) / 2;
      this.quad(at(a, false), at(a, true), at(b, true), at(b, false), hard ? [nor(m), nor(m), nor(m), nor(m)] : [nor(a), nor(a), nor(b), nor(b)], [out(a, false), out(a, true), out(b, true), out(b, false)], col, part);
      if (bx > 0.01) { const u: V = [0, 1, 0]; this.v([x, y1, z], u, u, col, part); this.v(at(b, true), u, out(b, true), col, part); this.v(at(a, true), u, out(a, true), col, part); }
      if (this.low) continue;
      const w: V = [0, -1, 0]; this.v([x, y0, z], w, w, col, part); this.v(at(a, false), w, out(a, false), col, part); this.v(at(b, false), w, out(b, false), col, part);
    }
    return this;
  }
  /** A round bar between two points. */
  limb(part: number, col: string, a: V, b: V, r0: number, r1 = r0, n = 5): this {
    if (this.low) n = 3;
    const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w: V = [d[0] / l, d[1] / l, d[2] / l], h: V = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u: V = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]];
    const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v: V = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const dir = (t: number): V => [u[0] * Math.cos(t) + v[0] * Math.sin(t), u[1] * Math.cos(t) + v[1] * Math.sin(t), u[2] * Math.cos(t) + v[2] * Math.sin(t)];
    const at = (q: V, e: V, r: number): V => [q[0] + e[0] * r, q[1] + e[1] * r, q[2] + e[2] * r], end = (e: V, s: number): V => [e[0] * 0.8 + w[0] * 0.6 * s, e[1] * 0.8 + w[1] * 0.6 * s, e[2] * 0.8 + w[2] * 0.6 * s];
    for (let i = 0; i < n; i++) {
      const e = dir((i / n) * 6.2832), f = dir(((i + 1) / n) * 6.2832);
      this.quad(at(a, f, r0), at(b, f, r1), at(b, e, r1), at(a, e, r0), [f, f, e, e], [end(f, -1), end(f, 1), end(e, 1), end(e, -1)], col, part);
      if (this.low) continue;
      this.v(b, w, w, col, part); this.v(at(b, e, r1), w, end(e, 1), col, part); this.v(at(b, f, r1), w, end(f, 1), col, part);
    }
    return this;
  }
  ball(part: number, col: string, c: V, r: V | number, n = 8, m = 5): this {
    if (this.low) { n = 5; m = 3; }
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    const p = (i: number, j: number): V => { const a = (i / n) * 6.2832, b = (j / m) * Math.PI - Math.PI / 2; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; };
    const at = (d: V): V => [c[0] + d[0] * rx, c[1] + d[1] * ry, c[2] + d[2] * rz], nor = (d: V): V => { const v: V = [d[0] / rx, d[1] / ry, d[2] / rz], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const q = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)];
      this.quad(at(q[0]), at(q[1]), at(q[2]), at(q[3]), q.map(nor) as [V, V, V, V], q.map(nor) as [V, V, V, V], col, part);
    }
    return this;
  }
}

const SKIN = '#e0ac80', LACQ = '#2e2630', STRAW = '#d9b45c', GOLD = '#f0c040', STEEL = '#dfe6ee', WOOD = '#8a5a34', DARK = '#33303f', WHITE = '#f3ead8', BONE = '#d9d3bd';
const { body, legL, legR, arm, flag, h1, h2, h3, h4, leaf } = PART;

/** Horns, a round bowl and a flared neck guard: the helmet of a man of rank. */
const kabuto = (m: Mesh, x: number, y: number, z: number, k: number, horns: number, col = LACQ) => {
  m.pillar(body, CLAN, x, z, y - 0.1 * k, y + 0.12 * k, 0.4 * k, 0.25 * k, 8);
  m.ball(body, col, [x, y + 0.14 * k, z], [0.24 * k, 0.21 * k, 0.25 * k], 8, 4).limb(body, CLAN, [x, y + 0.33 * k, z + 0.12 * k], [x, y + 0.3 * k, z - 0.22 * k], 0.09 * k, 0.07 * k, 4);
  m.box(body, col, [x, y + 0.08 * k, z + 0.24 * k], [0.34 * k, 0.05 * k, 0.16 * k]);
  for (const s of [-1, 1]) { m.limb(body, GOLD, [x + 0.05 * s * k, y + 0.18 * k, z + 0.24 * k], [x + 0.26 * s * k * horns, y + 0.36 * k * horns, z + 0.24 * k], 0.045 * k, 0.035 * k, 4); m.limb(body, GOLD, [x + 0.26 * s * k * horns, y + 0.36 * k * horns, z + 0.24 * k], [x + 0.2 * s * k * horns, y + 0.62 * k * horns, z + 0.22 * k], 0.035 * k, 0.01, 4); }
};
const sashimono = (m: Mesh, z: number, y: number, h: number) => {
  m.limb(flag, LACQ, [0, y, z], [0, y + h, z], 0.022, 0.022, 4);
  m.box(flag, CLAN, [0.2, y + h - 0.5, z], [0.42, 0.95, 0.035]).box(flag, WHITE, [0.2, y + h - 0.42, z], [0.43, 0.3, 0.045]);
};
const legs = (m: Mesh, col: string, shin: string, low: boolean) => { if (low) { for (const [p, s] of [[legL, -1], [legR, 1]] as const) m.limb(p, col, [0.14 * s, 0.82, 0], [0.16 * s, 0.42, 0.02], 0.15, 0.12).limb(p, shin, [0.16 * s, 0.43, 0.02], [0.16 * s, 0.02, 0.04], 0.11, 0.12); return; } for (const [p, s] of [[legL, -1], [legR, 1]] as const) m.limb(p, col, [0.14 * s, 0.82, 0], [0.16 * s, 0.4, 0.02], 0.15, 0.12).limb(p, shin, [0.16 * s, 0.42, 0.02], [0.16 * s, 0.06, 0], 0.1, 0.09).box(p, '#4a3a30', [0.16 * s, 0.05, 0.06], [0.15, 0.1, 0.3]); };
const horse = (m: Mesh, coat: string, mane: string, gear: string, skull = false) => {
  m.limb(body, coat, [0, 1.12, -0.72], [0, 1.14, 0.62], 0.36, 0.34, 8).ball(body, coat, [0, 1.13, -0.72], [0.37, 0.38, 0.36], 7, 4).ball(body, coat, [0, 1.15, 0.62], [0.33, 0.37, 0.34], 7, 4);
  m.limb(body, coat, [0, 1.3, 0.75], [0, 1.92, 1.2], 0.24, 0.16, 6).limb(body, skull ? BONE : coat, [0, 1.96, 1.16], [0, 1.72, 1.72], 0.17, 0.1, 6);
  m.limb(body, mane, [0, 1.5, 0.72], [0, 2.1, 1.08], 0.09, 0.07, 4).limb(body, mane, [0, 1.3, -1.02], [0, 0.6, -1.42], 0.11, 0.04, 4);
  if (skull) for (const s of [-1, 1]) m.ball(body, 'glow:#7fe8ff', [0.13 * s, 1.92, 1.3], 0.06, 5, 3);
  m.box(body, gear, [0, 1.4, -0.05], [0.8, 0.2, 0.85], 0.8).box(body, CLAN_L, [0, 1.18, -0.05], [0.8, 0.42, 0.55]);
  for (const [p, x, z] of [[h1, -0.2, 0.62], [h2, 0.2, 0.62], [h3, -0.21, -0.75], [h4, 0.21, -0.75]] as const) m.limb(p, coat, [x, 1.05, z], [x, 0.5, z], 0.15, 0.09).limb(p, skull ? BONE : mane, [x, 0.52, z], [x, 0, z], 0.08, 0.09);
};

/** Who fills the ranks. Every campaign brings its own cast: the same roles in other clothes. */
export type Cast = 'samurai' | 'bones';
/** One mesh per kind of soldier. `bones` wear the same armour. */
export function soldier(k: Kind, cast: Cast, low = false): Mesh {
  const m = new Mesh(low), dead = cast === 'bones', skin = dead ? BONE : SKIN;
  const face = (y: number, z: number) => {
    m.ball(body, skin, [0, y, z], [0.17, 0.2, 0.18], 7, 5);
    if (low && !dead) return;
    if (dead) { for (const s of [-1, 1]) m.ball(body, 'glow:#7fe8ff', [0.075 * s, y + 0.02, z + 0.15], 0.05, 5, 3); m.box(body, '#4a4438', [0, y - 0.11, z + 0.14], [0.14, 0.04, 0.06]); }
    else m.box(body, '#4a3428', [0, y + 0.02, z + 0.165], [0.2, 0.035, 0.03]).pillar(body, '#2a2230', 0, z - 0.06, y - 0.1, y + 0.12, 0.18, 0.18, 6);
  };
  if (k === 'giant') {
    const hide = '#c5423a';
    for (const [p, s] of [[legL, -1], [legR, 1]] as const) m.limb(p, hide, [0.36 * s, 1.15, 0], [0.44 * s, 0.15, 0.05], 0.34, 0.24, 7).box(p, hide, [0.44 * s, 0.09, 0.14], [0.42, 0.18, 0.6]);
    m.pillar(body, '#e0a83c', 0, 0, 0.8, 1.35, [0.78, 0.66], [0.62, 0.5], 9);
    for (const a of [0.3, 1.5, 2.6, 3.9, 5.2]) m.box(body, '#2a2230', [Math.cos(a) * 0.66, 1.05, Math.sin(a) * 0.56], [0.14, 0.34, 0.14]);
    m.ball(body, hide, [0, 1.75, 0.08], [0.72, 0.68, 0.6], 9, 6).ball(body, hide, [0, 2.2, -0.02], [0.86, 0.46, 0.5], 9, 5);
    m.ball(body, hide, [0, 2.72, 0.24], [0.38, 0.38, 0.38], 8, 6).ball(body, '#f4eee0', [0, 2.58, 0.56], [0.2, 0.07, 0.08], 6, 3);
    for (const s of [-1, 1]) {
      m.limb(body, '#f0e2b8', [0.2 * s, 2.98, 0.3], [0.34 * s, 3.5, 0.36], 0.11, 0.02, 6).ball(body, 'glow:#ffd34a', [0.15 * s, 2.78, 0.55], 0.07, 6, 4).limb(body, '#f4eee0', [0.13 * s, 2.54, 0.6], [0.15 * s, 2.72, 0.66], 0.045, 0.01, 4);
      m.ball(body, '#3a2438', [0.24 * s, 2.92, 0.02], [0.26, 0.24, 0.3], 7, 4);
    }
    m.limb(body, hide, [-0.82, 2.25, 0], [-1.02, 1.35, 0.3], 0.3, 0.22, 7).ball(body, hide, [-1.02, 1.28, 0.34], 0.25, 7, 4);
    m.limb(body, hide, [0.82, 2.25, 0], [0.98, 1.6, 0.5], 0.3, 0.22, 7).ball(arm, hide, [0.98, 1.55, 0.55], 0.25, 7, 4);
    m.limb(arm, '#4a4552', [0.98, 1.2, 0.55], [0.98, 3.6, 0.55], 0.1, 0.27, 7).ball(arm, '#4a4552', [0.98, 3.6, 0.55], 0.28, 7, 4);
    for (let i = 0; i < 9; i++) { const a = i * 2.1, y = 2.4 + i * 0.13; m.ball(arm, '#a9a4b8', [0.98 + Math.cos(a) * 0.24, y, 0.55 + Math.sin(a) * 0.24], 0.07, 4, 3); }
    return m;
  }
  if (k === 'horse' || k === 'general') {
    const g = k === 'general';
    horse(m, dead ? '#4a4660' : g ? '#efe6d8' : '#7a4a2c', dead ? '#8fd8ff' : g ? '#b9ab98' : '#33241f', LACQ, dead);
    m.pillar(body, CLAN_D, 0, -0.05, 1.42, 1.72, [0.42, 0.36], [0.28, 0.24], 8).pillar(body, CLAN, 0, -0.05, 1.68, 2.18, [0.27, 0.22], [0.36, 0.26], 8);
    if (g) m.box(body, GOLD, [0, 1.95, -0.3], [0.62, 0.86, 0.07], 0.8);
    for (const s of [-1, 1]) m.box(body, CLAN_D, [0.42 * s, 2.02, -0.05], [0.16, 0.34, 0.34]).limb(body, skin, [0.4 * s, 2.02, 0], [0.34 * s, 1.75, 0.34], 0.1, 0.08).limb(body, DARK, [0.34 * s, 1.5, 0.05], [0.46 * s, 0.95, 0.2], 0.15, 0.1);
    face(2.38, -0.02); kabuto(m, 0, 2.5, -0.03, 1.1, g ? 1.55 : 1);
    m.limb(arm, g ? LACQ : WOOD, [0.36, 0.7, 0.36], [0.36, 4.1, 0.36], 0.035, 0.035, 5).limb(arm, STEEL, [0.36, 4.1, 0.36], [0.36, 4.7, 0.36], 0.065, 0.01, 4);
    sashimono(m, -0.34, 1.9, g ? 2.4 : 1.9);
    return m;
  }
  const rank = k === 'sword' || k === 'ranger' || k === 'guard', bow = k === 'bow' || k === 'ranger', hat = k === 'spear' ? CLAN : k === 'gun' ? CLAN_D : STRAW; // seen from above a man is his hat, so it shows his side
  legs(m, rank ? DARK : dead ? '#57506a' : '#e8dcc4', dead ? BONE : rank ? LACQ : CLAN_D, low);
  m.pillar(body, rank ? CLAN_D : CLAN, 0, 0, 0.66, 1.02, [0.37, 0.31], [0.25, 0.2], 8);
  m.pillar(body, CLAN, 0, 0, 0.98, 1.5, [0.25, 0.2], [0.33, 0.23], 8).box(body, rank ? GOLD : WHITE, [0, 1.02, 0], [0.54, 0.08, 0.44]);
  for (const s of [-1, 1]) {
    if (rank) m.box(body, CLAN_D, [0.39 * s, 1.33, 0], [0.15, 0.36, 0.34]);
    const hand: V = bow ? [s < 0 ? -0.34 : 0.12, 1.38, s < 0 ? 0.55 : 0.3] : k === 'sword' ? [0.1 + 0.08 * s, 1.1, 0.38] : [0.26, s < 0 ? 1.25 : 1.05, 0.34];
    if (low) m.limb(rank ? arm : body, rank ? DARK : WHITE, [0.33 * s, 1.4, 0], hand, 0.1, 0.075);
    else m.limb(rank ? arm : body, rank ? DARK : WHITE, [0.33 * s, 1.4, 0], [(0.33 * s + hand[0]) / 2 + 0.06 * s, 1.18, 0.16], 0.1, 0.085).limb(rank ? arm : body, skin, [(0.33 * s + hand[0]) / 2 + 0.06 * s, 1.18, 0.16], hand, 0.075, 0.07);
  }
  face(1.68, 0.02);
  if (k === 'guard') { m.ball(body, dead ? '#5a5468' : WHITE, [0, 1.82, -0.02], [0.25, 0.27, 0.27], 8, 6).pillar(body, dead ? '#5a5468' : WHITE, 0, -0.04, 1.42, 1.72, [0.36, 0.3], [0.2, 0.2], 8).pillar(body, CLAN, 0, -0.01, 1.84, 1.93, 0.275, 0.265, 8); for (const s of [-1, 1]) m.box(body, CLAN, [0.44 * s, 1.24, 0.02], [0.13, 0.62, 0.42]); m.box(body, GOLD, [0, 1.28, 0.24], [0.34, 0.3, 0.05]); }
  else if (rank) kabuto(m, 0, 1.79, 0, 1.08, 1);
  else m.pillar(body, hat, 0, 0, 1.77, 2.07, 0.47, 0.03, 9).pillar(body, dead ? '#5a5468' : LACQ, 0, 0, 1.755, 1.785, 0.5, 0.49, 9);
  if (k === 'bow') m.pillar(body, CLAN, 0, 0, 1.9, 2.09, 0.27, 0.03, 9);
  if (k === 'spear') m.limb(arm, '#a8703e', [0.26, 0.1, 0.34], [0.26, 3.9, 0.34], 0.034, 0.03, 5).limb(arm, STEEL, [0.26, 3.9, 0.34], [0.26, 4.5, 0.34], 0.07, 0.01, 4).limb(arm, CLAN, [0.26, 3.72, 0.34], [0.26, 3.9, 0.34], 0.07, 0.05, 5);
  if (k === 'sword') m.limb(arm, LACQ, [0.1, 0.95, 0.38], [0.1, 1.28, 0.38], 0.045, 0.045, 5).box(arm, GOLD, [0.1, 1.3, 0.38], [0.17, 0.04, 0.17]).box(arm, STEEL, [0.1, 1.86, 0.36], [0.035, 1.1, 0.1], 0.6);
  if (k === 'guard') { m.limb(arm, '#7a2f35', [0.26, 0.2, 0.34], [0.26, 2.9, 0.34], 0.045, 0.04, 5).box(arm, GOLD, [0.26, 2.92, 0.34], [0.16, 0.07, 0.16]).box(arm, STEEL, [0.26, 3.32, 0.38], [0.045, 0.8, 0.2], 0.9).box(arm, STEEL, [0.26, 3.82, 0.5], [0.04, 0.42, 0.18], 0.35); }
  if (k === 'ranger') m.limb(body, LACQ, [-0.3, 1.12, 0.12], [-0.46, 0.86, -0.62], 0.05, 0.04, 5).limb(body, GOLD, [-0.27, 1.16, 0.2], [-0.24, 1.24, 0.4], 0.045, 0.045, 5);
  if (bow) {
    const p: V[] = [[-0.34, 0.45, 0.4], [-0.34, 0.95, 0.68], [-0.34, 1.5, 0.76], [-0.34, 2.1, 0.68], [-0.34, 2.65, 0.36]];
    for (let i = 0; i < 4; i++) m.limb(arm, i === 1 ? WHITE : '#8f3d2a', p[i], p[i + 1], 0.04, 0.04, 4);
    m.limb(arm, WHITE, p[0], p[4], 0.012, 0.012, 3).box(body, LACQ, [0.24, 1.25, -0.28], [0.16, 0.55, 0.16]).box(body, WHITE, [0.24, 1.6, -0.28], [0.14, 0.18, 0.14]);
  }
  if (k === 'gun') m.limb(arm, WOOD, [0.26, 0.7, 0.34], [0.26, 1.6, 0.34], 0.07, 0.05, 5).limb(arm, '#3d4250', [0.24, 1.1, 0.4], [0.24, 2.45, 0.4], 0.045, 0.045, 6);
  sashimono(m, -0.26, 1.2, rank ? 1.9 : 1.7);
  return m;
}

/** The river a bridge is built for: half its width. */
const RIVER = 6.4;
const STONE = '#8f8a80', TILE = '#3c4356', PLASTER = '#f4efe2', SNOW = '#f7f8f6';
const made = new Map<PropKind, Mesh>();
export function thing(k: PropKind): Mesh { let m = made.get(k); if (!m) made.set(k, (m = build(k))); return m; }
function build(k: PropKind): Mesh {
  const m = new Mesh();
  const roof = (y: number, w: number, d: number, up = 1.7, col = TILE) => m.pillar(body, col, 0, 0, y - 0.25, y + 0.1, [w * 0.74, d * 0.78], [w * 0.72, d * 0.76], 4, Math.PI / 4).pillar(body, col, 0, 0, y + 0.1, y + up, [w * 0.72, d * 0.76], [w * 0.48, d * 0.1], 4, Math.PI / 4).box(body, col, [0, y + up + 0.12, 0], [w * 0.74, 0.34, 0.5]);
  if (k === 'bridge') { // red and arched, like every bridge worth printing
    const L = span(RIVER), n = 13, at = (i: number) => -L + (2 * L * i) / n, y = (z: number) => deck(Math.abs(z), RIVER);
    for (let i = 0; i < n; i++) { const z = (at(i) + at(i + 1)) / 2; m.box(body, i % 2 ? '#c99a62' : '#bd8c55', [0, y(z) - 0.22, z], [10.4, 0.42, (2 * L) / n + 0.06]); }
    for (const s of [-1, 1]) { for (let i = 0; i < n; i++) m.limb(body, '#d8402c', [5.1 * s, y(at(i)) + 1.15, at(i)], [5.1 * s, y(at(i + 1)) + 1.15, at(i + 1)], 0.15, 0.15, 5).limb(body, '#d8402c', [5.1 * s, y(at(i)) + 0.6, at(i)], [5.1 * s, y(at(i + 1)) + 0.6, at(i + 1)], 0.08, 0.08, 4); for (let i = 0; i <= n; i += 2) m.pillar(body, i === 0 || i === n - 1 ? LACQ : '#d8402c', 5.1 * s, Math.min(L, at(i)), y(at(i)) - 0.3, y(at(i)) + 1.5, 0.2, 0.2, 6).ball(body, GOLD, [5.1 * s, y(at(i)) + 1.62, Math.min(L, at(i))], 0.2, 6, 4); for (const z of [-3.6, 0, 3.6]) m.pillar(body, '#8f3d2a', 3.6 * s, z, -2.4, y(z) - 0.3, 0.34, 0.3, 7); }
  } else if (k === 'paddy') { // mud banks round still water, rice in rows
    m.box(body, '#a98f5e', [0, 0.12, 0], [16, 0.5, 12.5]).box(body, '#7fb0b8', [0, 0.3, 0], [15, 0.2, 11.5]);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) m.pillar(leaf, (i + j) % 3 ? '#7fae4a' : '#96c258', -6.6 + i * 1.65, -4.7 + j * 1.88, 0.3, 1.05, 0.34, 0.05, 4);
  } else if (k === 'wall') m.box(body, STONE, [0, 0.6, 0], [4.04, 2.6, 3], 1).box(body, '#a29d92', [0.9, 1, 0], [1.3, 0.8, 3.06]).box(body, '#7d796f', [-1.1, 0.3, 0], [1.5, 0.7, 3.06]).box(body, PLASTER, [0, 3.1, 0], [4.04, 2.6, 1.7]).box(body, LACQ, [0, 3.2, 0], [0.5, 0.7, 1.76]).box(body, TILE, [0, 4.5, 0], [4.04, 0.4, 3]).box(body, TILE, [0, 4.85, 0], [4.04, 0.4, 1.9]).box(body, '#5a6278', [0, 5.15, 0], [4.04, 0.3, 0.7]);
  else if (k === 'gate') {
    for (const s of [-1, 1]) m.box(body, STONE, [6.2 * s, 1.6, 0], [3.6, 4.6, 4.6], 0.9).box(body, WOOD, [4.7 * s, 2.7, 0], [0.7, 5.4, 1.4]);
    m.box(body, WOOD, [0, 5.5, 0], [15, 0.7, 3.6]).box(body, PLASTER, [0, 7.3, 0], [13.6, 3, 3.4]).box(body, LACQ, [0, 7.4, 0], [11.6, 0.9, 3.5]); for (const x of [-4.4, -1.5, 1.5, 4.4]) m.box(body, WOOD, [x, 7.3, 0], [0.5, 3, 3.6]);
    roof(9, 17, 6, 2.4); for (const s of [-1, 1]) m.limb(body, GOLD, [3.9 * s, 11.5, 0], [4.5 * s, 12.6, 0], 0.3, 0.05, 5);
  } else if (k === 'door') { for (const s of [-1, 1]) { m.box(body, '#7a4c2c', [2.2 * s, 2.5, 0], [4.3, 5.2, 0.5]); for (const y of [0.9, 2.5, 4.1]) m.box(body, LACQ, [2.2 * s, y, 0], [4.36, 0.34, 0.62]); m.ball(body, GOLD, [0.6 * s, 2.5, 0.3], 0.2, 6, 4).ball(body, GOLD, [0.6 * s, 2.5, -0.3], 0.2, 6, 4); } }
  else if (k === 'tower') { m.pillar(body, STONE, 0, 0, -2, 4, [6.4, 6], [4.9, 4.6], 4, Math.PI / 4).box(body, PLASTER, [0, 5.7, 0], [6.6, 3.4, 6]).box(body, LACQ, [0, 6.2, 0], [5, 0.8, 6.1]).box(body, LACQ, [0, 6.2, 0], [6.7, 0.8, 4.4]); roof(7.6, 8.6, 7.8, 1.3); m.box(body, PLASTER, [0, 9.9, 0], [4.2, 2, 3.8]); roof(11, 6, 5.4, 1.6); }
  else if (k === 'fence') { for (let i = 0; i < 6; i++) { const x = -1.67 + i * 0.667, h = 3.3 + (i % 3) * 0.24; m.pillar(body, i % 2 ? '#a9794a' : '#996a3e', x, 0, -0.8, h, 0.35, 0.33, 6).pillar(body, '#caa06a', x, 0, h, h + 0.7, 0.33, 0.03, 6); } m.box(body, '#7c5230', [0, 1.1, 0.36], [4.02, 0.3, 0.16]).box(body, '#7c5230', [0, 2.5, 0.36], [4.02, 0.3, 0.16]).box(body, '#7c5230', [0, 1.1, -0.36], [4.02, 0.3, 0.16]).box(body, '#7c5230', [0, 2.5, -0.36], [4.02, 0.3, 0.16]); }
  else if (k === 'fgate') { for (const s of [-1, 1]) m.pillar(body, '#8a5a34', 4.2 * s, 0, -0.8, 6.6, 0.5, 0.44, 8).pillar(body, '#996a3e', 5.4 * s, 0, -0.8, 4.2, 0.4, 0.36, 6); m.box(body, '#8a5a34', [0, 5, 0], [9.6, 0.5, 0.6]).box(body, '#a9794a', [0, 5.9, 0], [9.6, 1.1, 0.24]).box(body, CLAN, [0, 5.9, 0], [3.4, 1.12, 0.3]).box(body, WHITE, [0, 5.9, 0], [1.1, 0.8, 0.36]); m.pillar(body, '#b08a4c', 0, 0, 6.6, 7.9, [7.2, 2.2], [6.4, 0.2], 4, Math.PI / 4); }
  else if (k === 'lookout') { for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) m.limb(body, '#8a5a34', [x * 1.25, -0.5, z * 1.25], [x, 6, z], 0.19, 0.16, 5); m.box(body, '#a9794a', [0, 5.8, 0], [4.2, 0.3, 4.2]); for (const s of [-1, 1]) m.box(body, '#996a3e', [2 * s, 6.5, 0], [0.18, 1.2, 4.1]).box(body, CLAN, [0, 6.5, 2.02 * s], [4.1, 1.1, 0.14]); for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) m.limb(body, '#8a5a34', [x, 6, z], [x, 8.8, z], 0.1, 0.1, 4); m.pillar(body, '#b08a4c', 0, 0, 8.6, 10.6, [3.9, 3.9], [0.3, 0.3], 4, Math.PI / 4); for (const y of [1.6, 3, 4.4]) m.box(body, '#7c5230', [0, y, 1.85 - y * 0.05], [1, 0.12, 0.12]); }
  else if (k === 'shrine') { m.box(body, STONE, [0, 0.3, 0], [11, 1.4, 9]).box(body, '#8d8f98', [0, 0.1, 5.2], [3.6, 0.7, 1.6]); for (const x of [-4, -1.4, 1.4, 4]) m.pillar(body, '#d8402c', x, 3.2, 1, 4.6, 0.24, 0.22, 8); m.box(body, PLASTER, [0, 2.8, -0.6], [8.2, 3.7, 5.4]).box(body, '#d8402c', [0, 4.5, -0.6], [8.5, 0.4, 5.7]).box(body, LACQ, [0, 2.6, 2.14], [2.6, 3, 0.12]); for (const x of [-2.9, 2.9]) m.box(body, '#b98d5a', [x, 2.7, 2.14], [1.8, 1.9, 0.12]); roof(4.9, 13.5, 11.5, 3, '#4d5a5a'); for (const s of [-1, 1]) m.limb(body, GOLD, [4.6 * s, 7.9, 0.5], [5.6 * s, 9.5, 1.1], 0.18, 0.12, 5).limb(body, GOLD, [4.6 * s, 7.9, -0.5], [5.6 * s, 9.5, -1.1], 0.18, 0.12, 5); m.limb(body, '#e8dcc0', [-3.4, 4.3, 3.5], [3.4, 4.3, 3.5], 0.22, 0.22, 6); }
  else if (k === 'cart') { for (const s of [-1, 1]) m.limb(body, LACQ, [1.12 * s, 0.8, 0], [1.3 * s, 0.8, 0], 0.82, 0.82, 10).limb(body, WOOD, [0.8 * s, 0.95, 1], [0.6 * s, 0.35, 3.3], 0.09, 0.07, 5); m.box(body, '#a9794a', [0, 1.05, 0], [2.1, 0.24, 3.2]); for (const [x, y, z] of [[-0.5, 1.6, -0.8], [0.5, 1.6, -0.8], [0, 1.6, 0.35], [0, 2.4, -0.4]]) m.pillar(body, '#e3c790', x, z, y - 0.45, y + 0.45, 0.46, 0.46, 8).pillar(body, '#8a6a3a', x, z, y - 0.08, y + 0.08, 0.48, 0.48, 8); }
  else if (k === 'tent') { m.pillar(body, WHITE, 0, 0, 0, 1.5, [2.9, 3.5], [2.45, 3], 4, Math.PI / 4).pillar(body, CLAN, 0, 0, 1.5, 2, [2.5, 3.05], [1.9, 2.5], 4, Math.PI / 4).pillar(body, WHITE, 0, 0, 2, 3.3, [1.9, 2.5], [0.1, 1.6], 4, Math.PI / 4).pillar(body, '#4a3a30', 0, 2.28, 0, 1.7, [0.75, 0.3], [0.1, 0.1], 4, Math.PI / 4).limb(body, WOOD, [0, 2.8, 1.2], [0, 3.9, 1.35], 0.08, 0.06, 5).limb(body, WOOD, [0, 2.8, -1.2], [0, 3.9, -1.35], 0.08, 0.06, 5); }
  else if (k === 'maku') { // the striped curtain round a general's camp
    for (let i = 0; i < 8; i++) { const x = -4.4 + i * 1.26, z = 0.16 * Math.sin(i * 1.9); m.box(body, i % 2 ? CLAN : WHITE, [x, 1.45, z], [1.28, 2.3, 0.08]); if (i % 2 === 0 && i) m.ball(body, CLAN, [x, 1.6, z], [0.4, 0.4, 0.1], 8, 4); }
    for (const x of [-5.1, 0, 5.1]) m.limb(body, LACQ, [x, -0.2, 0], [x, 3.1, 0], 0.09, 0.07, 5).ball(body, GOLD, [x, 3.15, 0], 0.13, 6, 4); m.limb(body, LACQ, [-5.1, 2.68, 0], [5.1, 2.68, 0], 0.05, 0.05, 4);
  } else if (k === 'fire') { for (let i = 0; i < 9; i++) { const a = i * 0.7; m.ball(body, i % 2 ? '#8d8f98' : '#74767f', [Math.cos(a) * 1.05, 0.12, Math.sin(a) * 1.05], [0.28, 0.2, 0.24], 6, 4); } for (const a of [0.2, 1.3, 2.4]) m.limb(body, '#5a3a26', [Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8], [-Math.cos(a) * 0.62, 0.3, -Math.sin(a) * 0.62], 0.13, 0.11, 6); for (const [x, z, h, r, c] of [[0, 0, 1.75, 0.5, '#e8622a'], [0.24, 0.1, 1.25, 0.34, '#f08a30'], [-0.24, -0.06, 1.35, 0.34, '#f08a30'], [0.02, 0.2, 1, 0.3, '#ffd35a']] as const) m.pillar(leaf, `glow:${c}`, x, z, 0.2, 0.55, r * 0.7, r, 6).pillar(leaf, `glow:${c}`, x, z, 0.55, h, r, 0.02, 6); }
  else if (k === 'rack') { for (const s of [-1, 1]) m.limb(body, WOOD, [1.5 * s, 0, -0.35], [1.5 * s, 1.9, 0], 0.08, 0.07, 5).limb(body, WOOD, [1.5 * s, 0, 0.35], [1.5 * s, 1.9, 0], 0.08, 0.07, 5); m.limb(body, WOOD, [-1.7, 1.75, 0], [1.7, 1.75, 0], 0.07, 0.07, 5); for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.5; m.limb(body, '#a8703e', [x, 0.05, 0.5], [x + 0.06, 4, -0.55], 0.04, 0.035, 5).limb(body, STEEL, [x + 0.06, 4, -0.55], [x + 0.07, 4.6, -0.72], 0.08, 0.01, 4); } }
  else if (k === 'barrel') m.pillar(body, '#c9985a', 0, 0, 0, 0.5, 0.36, 0.45, 9).pillar(body, '#c9985a', 0, 0, 0.5, 1, 0.45, 0.37, 9).pillar(body, LACQ, 0, 0, 0.2, 0.3, 0.42, 0.43, 9).pillar(body, LACQ, 0, 0, 0.7, 0.8, 0.44, 0.43, 9);
  else if (k === 'board') { // a shield of planks he carries in front, leaning back, so it shows from above too
    for (let i = 0; i < 4; i++) { const x = -0.42 + i * 0.28; m.limb(body, i % 2 ? '#d2a468' : '#c08f55', [x, 0.12, 1.12], [x, 1.72, 0.58], 0.17, 0.17, 4); } m.limb(body, CLAN, [-0.56, 1.24, 0.83], [0.56, 1.24, 0.83], 0.17, 0.17, 4).limb(body, '#7a4c2c', [-0.55, 0.5, 1.08], [0.55, 0.5, 1.08], 0.1, 0.1, 4);
  }
  else if (k === 'steed') horse(m, '#8a5a36', '#33241f', LACQ);
  else if (k === 'ridge') { m.pillar(leaf, '#8aa090', 0, 0, -45, -15, [98, 64], [58, 38], 11, 0.3).pillar(leaf, '#96ab98', 0, 0, -15, 0, [58, 38], [17, 12], 9, 0.7); }
  else if (k === 'snowpine') {
    m.limb(body, '#6a4a3c', [0, -0.5, 0], [0.3, 2.6, 0.1], 0.36, 0.24, 6).limb(body, '#6a4a3c', [0.3, 2.6, 0.1], [-0.1, 5.2, -0.1], 0.24, 0.12, 6);
    for (const [x, y, z, r, c] of [[1.7, 3.3, 0.5, 1.35, '#4f7f72'], [-1.6, 4, -0.4, 1.5, '#578a7a'], [0.3, 5, 0.3, 1.5, '#4f7f72'], [-0.1, 6.1, 0, 1.2, '#578a7a']] as const) m.ball(leaf, c, [x, y, z], [r, r * 0.5, r * 0.95], 8, 5).ball(leaf, SNOW, [x, y + r * 0.2, z], [r * 0.95, r * 0.42, r * 0.9], 8, 4);
  } else if (k === 'pine') {
    m.limb(body, '#7a4e36', [0, -0.5, 0], [0.35, 2.6, 0.1], 0.36, 0.24, 6).limb(body, '#7a4e36', [0.35, 2.6, 0.1], [-0.1, 5.2, -0.1], 0.24, 0.12, 6).limb(body, '#7a4e36', [0.3, 2.3, 0.1], [1.7, 3.2, 0.5], 0.14, 0.08, 5).limb(body, '#7a4e36', [0.2, 3.1, 0], [-1.5, 3.9, -0.4], 0.13, 0.07, 5);
    for (const [x, y, z, r, c] of [[1.8, 3.4, 0.5, 1.35, '#3f7a4c'], [-1.6, 4.1, -0.4, 1.5, '#4a8a52'], [0.2, 4.7, 1.1, 1.3, '#3f7a4c'], [0.5, 5.2, -1, 1.25, '#4a8a52'], [-0.1, 6, 0, 1.45, '#5a9a58']] as const) m.ball(leaf, c, [x, y, z], [r, r * 0.52, r * 0.95], 9, 5);
  } else if (k === 'sakura' || k === 'maple' || k === 'oak') {
    const [a, b, d] = k === 'sakura' ? ['#f4a9bd', '#f7bccb', '#fbd0da'] : k === 'maple' ? ['#cf4f2c', '#dd6f30', '#e89a3c'] : ['#5f9a48', '#74ab55', '#8abb62'];
    m.limb(body, '#6a4440', [0, -0.5, 0], [0.2, 2, 0], 0.34, 0.24, 6).limb(body, '#6a4440', [0.2, 1.8, 0], [1.4, 3.3, 0.3], 0.18, 0.1, 5).limb(body, '#6a4440', [0.1, 1.8, 0], [-1.3, 3.2, -0.3], 0.18, 0.1, 5);
    for (const [x, y, z, r, c] of [[1.5, 3.7, 0.4, 1.4, a], [-1.5, 3.6, -0.4, 1.5, b], [0, 4.6, 0, 1.7, d], [0.2, 3.7, 1.4, 1.2, a], [-0.1, 3.8, -1.4, 1.25, b]] as const) m.ball(leaf, c, [x, y, z], [r, r * 0.78, r], 9, 6);
  } else if (k === 'rock') m.ball(body, '#8d8f98', [0, 0.35, 0], [1.1, 0.8, 0.85], 7, 4).ball(body, '#7c7e8a', [0.8, 0.15, 0.4], [0.6, 0.45, 0.55], 6, 4).ball(body, '#7f9a5a', [-0.1, 0.92, 0], [0.7, 0.28, 0.55], 7, 3);
  else if (k === 'torii') {
    for (const s of [-1, 1]) m.pillar(body, '#d8402c', 2.6 * s, 0, 0.5, 6.2, 0.34, 0.28, 9).pillar(body, LACQ, 2.6 * s, 0, -0.5, 0.6, 0.42, 0.4, 9);
    m.box(body, '#d8402c', [0, 4.9, 0], [6.6, 0.4, 0.34]).box(body, '#d8402c', [0, 6.25, 0], [7.8, 0.42, 0.5]).box(body, LACQ, [0, 6.6, 0], [8.8, 0.32, 0.72]).box(body, '#d8402c', [0, 5.55, 0], [0.4, 0.9, 0.3]);
    for (const s of [-1, 1]) m.limb(body, LACQ, [4.2 * s, 6.6, 0], [4.9 * s, 6.95, 0], 0.2, 0.17, 4);
  } else if (k === 'house') m.box(body, '#efe2c6', [0, 1.3, 0], [6, 2.8, 4.4]).box(body, WOOD, [0, 1.2, 2.22], [1.6, 2.2, 0.1]).pillar(body, '#b08a4c', 0, 0, 2.5, 5.4, [5.4, 4.4], [3.2, 0.3], 4, Math.PI / 4).pillar(body, '#c9a462', 0, 0, 3.3, 3.55, [4.95, 3.5], [4.8, 3.2], 4, Math.PI / 4).box(body, '#6a4a2c', [0, 5.5, 0], [5.2, 0.5, 0.9]).box(body, '#7a5a34', [-1.7, 5.7, 0], [0.3, 0.5, 1.5]).box(body, '#7a5a34', [0, 5.7, 0], [0.3, 0.5, 1.5]).box(body, '#7a5a34', [1.7, 5.7, 0], [0.3, 0.5, 1.5]);
  else if (k === 'flag') m.limb(body, LACQ, [0, 0, 0], [0, 7.4, 0], 0.08, 0.06, 5).box(leaf, CLAN, [0.62, 5.2, 0], [1.15, 4, 0.06]).box(leaf, WHITE, [0.62, 5.7, 0], [1.16, 1, 0.08]).ball(leaf, CLAN_D, [0.62, 5.7, 0], [0.32, 0.32, 0.09], 8, 4);
  else if (k === 'stake') { for (const x of [-1.6, -0.55, 0.5, 1.55]) m.limb(body, '#a87845', [x, -0.3, -0.7], [x + 0.1, 2.1, 0.9], 0.13, 0.02, 5); m.limb(body, '#8a5a34', [-2, 0.8, 0.1], [2, 0.85, 0.1], 0.1, 0.1, 5); }
  else if (k === 'lantern') m.box(body, '#8d8f98', [0, 0.2, 0], [1, 0.4, 1]).pillar(body, '#9a9ca6', 0, 0, 0.4, 1.4, 0.2, 0.17, 7).box(body, 'glow:#ffc860', [0, 1.75, 0], [0.62, 0.55, 0.62]).pillar(body, '#7c7e8a', 0, 0, 2, 2.6, 0.85, 0.08, 4, Math.PI / 4);
  else if (k === 'castle') {
    const roof = '#3c4356', tier = (y: number, w: number, h: number) => { m.box(body, '#f4efe2', [0, y + h / 2, 0], [w, h, w * 0.8]); m.box(body, WOOD, [0, y + 0.4, 0], [w * 1.01, 0.7, w * 0.81]); for (const s of [-0.3, 0, 0.3]) m.box(body, LACQ, [w * s, y + h * 0.6, w * 0.4], [w * 0.09, h * 0.26, 0.3]).box(body, LACQ, [w * s, y + h * 0.6, -w * 0.4], [w * 0.09, h * 0.26, 0.3]); m.pillar(body, roof, 0, 0, y + h, y + h + 2.1, [w * 0.92, w * 0.76], [w * 0.52, w * 0.42], 4, Math.PI / 4).pillar(body, roof, 0, 0, y + h - 0.35, y + h + 0.05, [w * 0.95, w * 0.79], [w * 0.92, w * 0.76], 4, Math.PI / 4); };
    m.pillar(body, '#8f8a80', 0, 0, -6, 5, [21, 18], [15, 12.5], 4, Math.PI / 4);
    tier(5, 17, 4.6); tier(11.2, 13, 4); tier(16.8, 9.6, 3.6); tier(22, 6.6, 3.2);
    m.pillar(body, roof, 0, 0, 27.2, 29.6, [3.4, 2.8], [1.8, 0.2], 4, Math.PI / 4); for (const s of [-1, 1]) m.limb(body, GOLD, [1.7 * s, 29.4, 0], [2.3 * s, 31, 0], 0.4, 0.05, 5);
    for (const x of [-17, 17]) m.box(body, '#f4efe2', [x, 7, 2], [6, 4, 5]).pillar(body, roof, x, 2, 9, 11.6, [5.2, 4.6], [1.6, 0.3], 4, Math.PI / 4).pillar(body, '#8f8a80', x, 2, -6, 5.2, [7, 6.4], [5, 4.6], 4, Math.PI / 4);
  } else if (k === 'fuji') {
    const rings: [number, number][] = [[0, 150], [14, 112], [30, 78], [46, 50], [62, 27], [74, 13], [80, 10]];
    for (let i = 0; i < rings.length - 1; i++) m.pillar(body, i >= 4 ? '#f6f3ee' : i === 3 ? '#a9b8d0' : '#6d86ac', 0, 0, rings[i][0], rings[i + 1][0], rings[i][1], rings[i + 1][1], 26);
  }
  return m;
}
