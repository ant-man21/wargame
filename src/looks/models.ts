// Small round figures built from simple shapes. x is right, y up, z forward; metres.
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
  const rank = k === 'sword', hat = k === 'spear' ? CLAN : k === 'gun' ? CLAN_D : STRAW; // seen from above a man is his hat, so it shows his side
  legs(m, rank ? DARK : dead ? '#57506a' : '#e8dcc4', dead ? BONE : rank ? LACQ : CLAN_D, low);
  m.pillar(body, rank ? CLAN_D : CLAN, 0, 0, 0.66, 1.02, [0.37, 0.31], [0.25, 0.2], 8);
  m.pillar(body, CLAN, 0, 0, 0.98, 1.5, [0.25, 0.2], [0.33, 0.23], 8).box(body, rank ? GOLD : WHITE, [0, 1.02, 0], [0.54, 0.08, 0.44]);
  for (const s of [-1, 1]) {
    if (rank) m.box(body, CLAN_D, [0.39 * s, 1.33, 0], [0.15, 0.36, 0.34]);
    const hand: V = k === 'bow' ? [s < 0 ? -0.34 : 0.12, 1.38, s < 0 ? 0.55 : 0.3] : k === 'sword' ? [0.1 + 0.08 * s, 1.1, 0.38] : [0.26, s < 0 ? 1.25 : 1.05, 0.34];
    if (low) m.limb(rank ? arm : body, rank ? DARK : WHITE, [0.33 * s, 1.4, 0], hand, 0.1, 0.075);
    else m.limb(rank ? arm : body, rank ? DARK : WHITE, [0.33 * s, 1.4, 0], [(0.33 * s + hand[0]) / 2 + 0.06 * s, 1.18, 0.16], 0.1, 0.085).limb(rank ? arm : body, skin, [(0.33 * s + hand[0]) / 2 + 0.06 * s, 1.18, 0.16], hand, 0.075, 0.07);
  }
  face(1.68, 0.02);
  if (rank) kabuto(m, 0, 1.79, 0, 1.08, 1);
  else m.pillar(body, hat, 0, 0, 1.77, 2.07, 0.47, 0.03, 9).pillar(body, dead ? '#5a5468' : LACQ, 0, 0, 1.755, 1.785, 0.5, 0.49, 9);
  if (k === 'bow') m.pillar(body, CLAN, 0, 0, 1.9, 2.09, 0.27, 0.03, 9);
  if (k === 'spear') m.limb(arm, '#a8703e', [0.26, 0.1, 0.34], [0.26, 3.9, 0.34], 0.034, 0.03, 5).limb(arm, STEEL, [0.26, 3.9, 0.34], [0.26, 4.5, 0.34], 0.07, 0.01, 4).limb(arm, CLAN, [0.26, 3.72, 0.34], [0.26, 3.9, 0.34], 0.07, 0.05, 5);
  if (k === 'sword') m.limb(arm, LACQ, [0.1, 0.95, 0.38], [0.1, 1.28, 0.38], 0.045, 0.045, 5).box(arm, GOLD, [0.1, 1.3, 0.38], [0.17, 0.04, 0.17]).box(arm, STEEL, [0.1, 1.86, 0.36], [0.035, 1.1, 0.1], 0.6);
  if (k === 'bow') {
    const p: V[] = [[-0.34, 0.45, 0.4], [-0.34, 0.95, 0.68], [-0.34, 1.5, 0.76], [-0.34, 2.1, 0.68], [-0.34, 2.65, 0.36]];
    for (let i = 0; i < 4; i++) m.limb(arm, i === 1 ? WHITE : '#8f3d2a', p[i], p[i + 1], 0.04, 0.04, 4);
    m.limb(arm, WHITE, p[0], p[4], 0.012, 0.012, 3).box(body, LACQ, [0.24, 1.25, -0.28], [0.16, 0.55, 0.16]).box(body, WHITE, [0.24, 1.6, -0.28], [0.14, 0.18, 0.14]);
  }
  if (k === 'gun') m.limb(arm, WOOD, [0.26, 0.7, 0.34], [0.26, 1.6, 0.34], 0.07, 0.05, 5).limb(arm, '#3d4250', [0.24, 1.1, 0.4], [0.24, 2.45, 0.4], 0.045, 0.045, 6);
  sashimono(m, -0.26, 1.2, k === 'sword' ? 1.9 : 1.7);
  return m;
}

export type PropMesh = 'pine' | 'sakura' | 'rock' | 'torii' | 'house' | 'flag' | 'stake' | 'lantern' | 'castle' | 'fuji';
export function thing(k: PropMesh): Mesh {
  const m = new Mesh();
  if (k === 'pine') {
    m.limb(body, '#7a4e36', [0, -0.5, 0], [0.35, 2.6, 0.1], 0.36, 0.24, 6).limb(body, '#7a4e36', [0.35, 2.6, 0.1], [-0.1, 5.2, -0.1], 0.24, 0.12, 6).limb(body, '#7a4e36', [0.3, 2.3, 0.1], [1.7, 3.2, 0.5], 0.14, 0.08, 5).limb(body, '#7a4e36', [0.2, 3.1, 0], [-1.5, 3.9, -0.4], 0.13, 0.07, 5);
    for (const [x, y, z, r, c] of [[1.8, 3.4, 0.5, 1.35, '#3f7a4c'], [-1.6, 4.1, -0.4, 1.5, '#4a8a52'], [0.2, 4.7, 1.1, 1.3, '#3f7a4c'], [0.5, 5.2, -1, 1.25, '#4a8a52'], [-0.1, 6, 0, 1.45, '#5a9a58']] as const) m.ball(leaf, c, [x, y, z], [r, r * 0.52, r * 0.95], 9, 5);
  } else if (k === 'sakura') {
    m.limb(body, '#6a4440', [0, -0.5, 0], [0.2, 2, 0], 0.34, 0.24, 6).limb(body, '#6a4440', [0.2, 1.8, 0], [1.4, 3.3, 0.3], 0.18, 0.1, 5).limb(body, '#6a4440', [0.1, 1.8, 0], [-1.3, 3.2, -0.3], 0.18, 0.1, 5);
    for (const [x, y, z, r, c] of [[1.5, 3.7, 0.4, 1.4, '#f4a9bd'], [-1.5, 3.6, -0.4, 1.5, '#f7bccb'], [0, 4.6, 0, 1.7, '#fbd0da'], [0.2, 3.7, 1.4, 1.2, '#f4a9bd'], [-0.1, 3.8, -1.4, 1.25, '#f7bccb']] as const) m.ball(leaf, c, [x, y, z], [r, r * 0.78, r], 9, 6);
  } else if (k === 'rock') m.ball(body, '#8d8f98', [0, 0.35, 0], [1.1, 0.8, 0.85], 7, 4).ball(body, '#7c7e8a', [0.8, 0.15, 0.4], [0.6, 0.45, 0.55], 6, 4).ball(body, '#7f9a5a', [-0.1, 0.92, 0], [0.7, 0.28, 0.55], 7, 3);
  else if (k === 'torii') {
    for (const s of [-1, 1]) m.pillar(body, '#d8402c', 2.6 * s, 0, 0.5, 6.2, 0.34, 0.28, 9).pillar(body, LACQ, 2.6 * s, 0, -0.5, 0.6, 0.42, 0.4, 9);
    m.box(body, '#d8402c', [0, 4.9, 0], [6.6, 0.4, 0.34]).box(body, '#d8402c', [0, 6.25, 0], [7.8, 0.42, 0.5]).box(body, LACQ, [0, 6.6, 0], [8.8, 0.32, 0.72]).box(body, '#d8402c', [0, 5.55, 0], [0.4, 0.9, 0.3]);
    for (const s of [-1, 1]) m.limb(body, LACQ, [4.2 * s, 6.6, 0], [4.9 * s, 6.95, 0], 0.2, 0.17, 4);
  } else if (k === 'house') m.box(body, '#efe2c6', [0, 1.3, 0], [6, 2.8, 4.4]).box(body, WOOD, [0, 1.2, 2.22], [1.6, 2.2, 0.1]).pillar(body, '#b08a4c', 0, 0, 2.5, 5.4, [5.4, 4.4], [2.2, 0.35], 4, Math.PI / 4).box(body, '#7a5a34', [0, 5.45, 0], [3.6, 0.4, 0.6]);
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
