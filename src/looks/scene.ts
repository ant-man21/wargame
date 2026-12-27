// The camp at night, painted like a print: sky, castle and hills in a still picture, and in front of it the fire, the people and whatever drifts by.
import type { Season, Sky } from '../land.ts';
import { clamp, hash, lerp } from '../util.ts';
import { Brush, INK, type P, type Poly, bend } from './brush.ts';
import * as People from './people.ts';

/** Who is here tonight. `kinds` are your men's weapons, `men` how many you have, `step` how near the castle is (0 to 5). */
export type Tonight = { seed: number; step: number; men: number; kinds: string[]; captain: boolean; horses: boolean; guests: string[]; joined: string | null; season: Season; /** Tomorrow's weather. */ sky: Sky };
/** How much of the page is covered at the bottom and on the right, and how much of the sky on the right. */
export type Cover = [number, number, number];

/** One evening for each step of the road. */
export type Mood = { sky: [string, string, string]; band: string; disc: string; far: [string, string]; hill: [string, string]; land: [string, string]; mist: string; shade: string; dim: number; stars?: boolean };
export const MOODS: Mood[] = [
  { sky: ['#355a8c', '#e8a866', '#f8dca4'], band: '#1f3a66', disc: '#d8402c', far: ['#7d86a8', '#e9bf94'], hill: ['#5d7f72', '#d9c08c'], land: ['#a9a765', '#77824f'], mist: '#f8e6bd', shade: '#2c2f5c', dim: 0.16 },
  { sky: ['#3d4a86', '#c77f8f', '#f4c9a0'], band: '#262c5c', disc: '#f3e6bc', far: ['#6f6f9e', '#dba596'], hill: ['#56707a', '#c9a58c'], land: ['#93976a', '#626f52'], mist: '#f2d5b8', shade: '#2b2a5a', dim: 0.24 },
  { sky: ['#16264c', '#33568a', '#8fb0bd'], band: '#0d1734', disc: '#f8efcd', far: ['#3f5f8c', '#7fa2b4'], hill: ['#33566b', '#6d94a0'], land: ['#6f8570', '#43594f'], mist: '#b9ced0', shade: '#16204c', dim: 0.34, stars: true },
  { sky: ['#5b7a9c', '#e9b7a0', '#fbe6c2'], band: '#36547c', disc: '#e4573a', far: ['#8893ae', '#efcdb2'], hill: ['#6a8a7c', '#dcc89c'], land: ['#a3a877', '#74845c'], mist: '#fbeccd', shade: '#38406c', dim: 0.16 },
  { sky: ['#1b1f48', '#5a4a86', '#c08a9c'], band: '#10122f', disc: '#f6e9c4', far: ['#4c4a80', '#a07c98'], hill: ['#40567a', '#94809a'], land: ['#7d8272', '#4d5752'], mist: '#d6bcc0', shade: '#1a1a4a', dim: 0.32, stars: true },
  { sky: ['#3b1730', '#b33a2c', '#f2a552'], band: '#220c1f', disc: '#f8d98a', far: ['#6c3040', '#d8703c'], hill: ['#573a4a', '#cf7c48'], land: ['#97835a', '#5f5340'], mist: '#f4bd78', shade: '#2c143a', dim: 0.3 },
];
export const LEAF: Record<Season, [string, string, string]> = { spring: ['#e79ab0', '#f7c8d0', '#c76b88'], summer: ['#4f8a55', '#7fae63', '#2f5f45'], autumn: ['#e07a2c', '#f2a83e', '#b04a26'], snow: ['#dfe6ea', '#ffffff', '#9db0c0'], dusk: ['#4a7a58', '#76a066', '#2c5546'] };
export const PINE: [string, string, string] = ['#33695a', '#5a9068', '#1f4642'];
export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// ---- trees, cut in flat pads
/** A pad of leaves: scalloped on top, flat below, lighter where the light falls. */
function pad(b: Brush, x: number, y: number, w: number, h: number, [mid, hi, low]: [string, string, string], line: number, seed: number): void {
  const n = Math.max(4, Math.round(w / h) + 2), ring = (k: number, d: number): Poly => { const p: Poly = []; for (let i = 0; i < n; i++) { const a = Math.PI - (i / (n - 1)) * Math.PI, r = (0.26 + hash(i, seed) * 0.08) * k; for (let j = 0; j <= 4; j++) { const q = a + Math.PI * 0.5 - (j / 4) * Math.PI; p.push([x + (Math.cos(a) * 0.4 * k + Math.cos(q) * r * 0.5) * w, y + d - (Math.sin(a) * 0.62 * k + Math.sin(q) * r) * h]); } } return p; };
  b.poly(ring(1, 0), mid, { line, fade: low }).poly(ring(0.7, -h * 0.2), hi, { line: 0 });
  for (let i = 0; i < n + 2; i++) { const q = x + (hash(i, seed + 3) - 0.5) * w * 0.8, r = y - hash(i, seed + 5) * h * 0.6; b.stroke([[q - w * 0.05, r], [q, r - h * 0.09], [q + w * 0.05, r]], line * 0.55, low); }
}
export function tree(b: Brush, h: number, leaf: [string, string, string], pine: boolean, seed: number, line = 1.6): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.3, w = h * 0.055, at = (t: number): [number, number] => [Math.sin(t * 3.4 + seed) * h * 0.05 * (1 - t * 0.4) + lean * t, -h * t * 0.86];
  const L: P[] = [], R: P[] = []; for (let i = 0; i <= 5; i++) { const t = i / 5, [x, y] = at(t), r = w * (1.15 - t * 0.85) * (i ? 1 : 1.7); L.push([x - r, y]); R.unshift([x + r, y]); }
  b.shape([...L, ...R], '#6d4a38', { line, fade: '#4a3230', up: false });
  const pads = pine ? [[0.36, -0.3, 0.42], [0.48, 0.32, 0.46], [0.63, -0.2, 0.46], [0.76, 0.2, 0.4], [0.93, 0, 0.42]] : [[0.5, -0.27, 0.46], [0.54, 0.28, 0.48], [0.72, -0.12, 0.56], [0.78, 0.2, 0.48], [0.94, 0.02, 0.46]];
  pads.forEach(([t, dx, pw], i) => { const [x, y] = at(t); b.stroke([[x, y + h * 0.05], [x + dx * h * 0.5, y + h * 0.01], [x + dx * h, y - h * 0.02]], w * 0.9, '#5a3c32'); pad(b, x + dx * h, y, pw * h, h * (pine ? 0.15 : 0.24), leaf, line, seed * 7 + i); });
}
/** A bough hanging in from the corner, close to you, as in the old prints. */
export function bough(b: Brush, s: number, leaf: [string, string, string], pine: boolean, seed: number): void {
  b.shape([[-20 * s, 6 * s], [30 * s, 14 * s], [74 * s, 34 * s], [112 * s, 40 * s], [146 * s, 60 * s], [112 * s, 47 * s], [72 * s, 44 * s], [28 * s, 28 * s], [-20 * s, 26 * s]], '#5a3c32', { line: 2 });
  for (const [x, y, w] of [[8, 22, 74], [46, 40, 70], [92, 38, 58], [30, 66, 50], [128, 66, 52], [82, 68, 44]] as const) pad(b, x * s, y * s, w * s, (pine ? 21 : 27) * s, leaf, 1.7, seed + x);
}

// ---- the castle
/** About 170 high and 190 wide, standing on 0. `lit` windows. */
export function keep(b: Brush, lit: boolean, seed: number, line = 1.5): void {
  const wall = '#f3ead6', roof = '#3b4763', tile = '#2a3450', win = lit ? '#ffcf5e' : '#2f2b3c', c = b.c;
  const stones = (x: number, w: number, top: number, h: number) => {
    const o: P[] = [[x - w / 2, top, 1], [x + w / 2, top, 1], [x + w / 2 + h * 0.14, top + h * 0.5], [x + w / 2 + h * 0.42, top + h, 1], [x - w / 2 - h * 0.42, top + h, 1], [x - w / 2 - h * 0.14, top + h * 0.5]], p = bend(o);
    b.poly(p, '#9a948c', { line: 0, fade: '#6d6a72' }); c.save(); c.beginPath(); p.forEach(([q, r], i) => (i ? c.lineTo(q, r) : c.moveTo(q, r))); c.clip();
    for (let y = top, j = 0; y < top + h; y += 6.4, j++) for (let q = x - w, i = 0; q < x + w; q += 9 + hash(i, j) * 5, i++) b.poly([[q, y + 0.6], [q + 8, y + 0.2 + hash(i, j + 3)], [q + 9, y + 5.4], [q + 1, y + 5.8]], hash(i, j + 9 + seed) > 0.6 ? '#b1aaa0' : '#8b8580', { line: 0.7 });
    c.restore(); b.line(p, line, INK, true);
  };
  const storey = (x: number, y: number, w: number, h: number, n: number) => { b.poly([[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]], wall, { line, fade: '#d9ccb4' }); b.poly([[x - w / 2, y - h * 0.3], [x + w / 2, y - h * 0.3], [x + w / 2, y], [x - w / 2, y]], '#4b4450', { line: line * 0.7 }); for (let i = 0; i < n; i++) { const q = x + ((i + 0.5) / n - 0.5) * w * 0.86; b.poly([[q - 2.4, y - h * 0.8], [q + 2.4, y - h * 0.8], [q + 2.4, y - h * 0.4], [q - 2.4, y - h * 0.4]], win, { line: line * 0.6 }).stroke([[q, y - h * 0.8], [q, y - h * 0.4]], 0.7); } };
  const tiles = (x: number, y: number, w: number, h: number, top: number) => { const e = w * 0.09 + 3; b.shape([[x - w / 2 - e, y - 2.4, 1], [x - w * 0.36, y - h * 0.42], [x - top / 2, y - h, 1], [x + top / 2, y - h, 1], [x + w * 0.36, y - h * 0.42], [x + w / 2 + e, y - 2.4, 1], [x + w * 0.3, y + 2], [x - w * 0.3, y + 2]], roof, { line, cut: 'stripes', mark: tile, size: 3.4 }).stroke([[x - w / 2 - e, y - 1], [x - w * 0.3, y + 3], [x + w * 0.3, y + 3], [x + w / 2 + e, y - 1]], line * 0.9, wall); };
  const gable = (x: number, y: number, w: number, h: number) => { b.shape([[x - w / 2 - 3, y, 1], [x - w * 0.2, y - h * 0.5], [x, y - h, 1], [x + w * 0.2, y - h * 0.5], [x + w / 2 + 3, y, 1]], roof, { line }).shape([[x - w * 0.34, y - 0.6, 1], [x - w * 0.12, y - h * 0.4], [x, y - h * 0.72, 1], [x + w * 0.12, y - h * 0.4], [x + w * 0.34, y - 0.6, 1]], wall, { line: line * 0.7 }).dot(x, y - h * 0.28, w * 0.07, '#e8b23c', 0.7); };
  for (const x of [-72, 72]) { stones(x, 30, -30, 30); storey(x, -30, 25, 15, 2); tiles(x, -44, 27, 12, 12); }
  stones(0, 92, -44, 44);
  storey(0, -44, 80, 21, 6); tiles(0, -64, 84, 15, 62); gable(-20, -66, 30, 17); gable(20, -66, 30, 17);
  storey(0, -77, 60, 18, 4); tiles(0, -94, 64, 14, 46); gable(0, -95, 34, 19);
  storey(0, -106, 43, 16, 3); tiles(0, -121, 47, 12, 32);
  storey(0, -131, 29, 14, 2); tiles(0, -144, 34, 17, 19);
  for (const s of [-1, 1]) b.shape([[s * 7, -160], [s * 10, -168], [s * 14, -171, 1], [s * 12, -165], [s * 11, -159]], '#e8b23c', { line: line * 0.8 }); b.stroke([[-10, -161], [0, -160.4], [10, -161]], 3, '#2a3450');
}

// ---- hills and mist
export function ridge(b: Brush, w: number, y: number, amp: number, foot: number, seed: number, from: string, to: string, line: number): Poly {
  const p: Poly = []; for (let i = 0; i <= 60; i++) { const t = i / 60; p.push([t * w, y - amp * (0.5 * Math.sin(t * 5.2 + seed * 1.7) + 0.3 * Math.sin(t * 11 + seed * 3.1) + 0.12 * Math.sin(t * 23 + seed))]); }
  b.poly([[-9, foot], ...p.map(([x, q]): [number, number] => [x, q]), [w + 9, foot]], from, { line: 0, fade: to }); b.line(p, line, INK); return p;
}
/** Bars of mist with round ends, piled up. */
export function mist(b: Brush, x: number, y: number, w: number, h: number, n: number, colour: string, seed: number): void {
  const c = b.c, bars = Array.from({ length: n }, (_, i) => { const l = w * (0.5 + hash(i, seed) * 0.5); return [x + (hash(i, seed + 4) - 0.5) * w * 0.5 - l / 2, y + i * h * 0.92, l] as const; });
  for (const [grow, col] of [[1.4, INK], [0, colour]] as const) { c.fillStyle = col; for (const [q, r, l] of bars) { c.beginPath(); c.roundRect(q - grow, r - grow, l + grow * 2, h + grow * 2, h); c.fill(); } }
}

/** All that's far away: sky, mountain, and the castle on its hill, up to `hy`. Shared by the camp and the view up the road. */
export type Far = { night: Tonight; w: number; h: number; hy: number; k: number; /** Where the castle stands, how big, and how big the sun is. */ cx: number; cs: number; dr: number; /** Dots on the screen for each measure. */ d: number };
export function distance(b: Brush, f: Far): void {
  const { night: n, w, h, hy, k, cx, cs, dr, d } = f, g = b.c, m = MOODS[clamp(n.step, 0, 5)], gy = hy + 14 * k, seed = n.seed * 7 + n.step, r = (i: number) => hash(i, seed), leaf = LEAF[n.season], pine = n.season === 'summer' || n.season === 'dusk', green: [string, string, string] = n.season === 'snow' ? LEAF.snow : PINE;
  // sky, with the dark band along the top that every print has
  const s = g.createLinearGradient(0, 0, 0, hy); s.addColorStop(0, m.sky[0]); s.addColorStop(0.6, m.sky[1]); s.addColorStop(1, m.sky[2]); g.fillStyle = s; g.fillRect(0, 0, w, h);
  const t = g.createLinearGradient(0, 0, 0, hy * 0.34); t.addColorStop(0, m.band); t.addColorStop(1, `${m.band}00`); g.fillStyle = t; g.fillRect(0, 0, w, hy);
  if (m.stars) for (let i = 0; i < 46; i++) { const x = r(i) * w, y = r(i + 60) * hy * 0.8; b.poly([[x, y - 1.6], [x + 0.7, y], [x, y + 1.6], [x - 0.7, y]], '#f8efcd', { line: 0 }); }
  // the castle is nearer every night
  const near = clamp(n.step, 0, 5) / 5, top = hy - k * lerp(26, 12, near), dx = cx - k * lerp(14, 58, near), dy = top - cs * 92;
  g.fillStyle = m.disc; g.beginPath(); g.arc(dx, Math.max(dy, dr * 0.9 + 40 * k), dr, 0, 7); g.fill();
  mist(b, w * 0.2, hy * 0.42, w * 0.34, 7 * k, 3, m.mist, seed); mist(b, w * 0.93, hy * 0.3, w * 0.3, 6 * k, 2, m.mist, seed + 8);
  for (let i = 0; i < 5; i++) { const x = w * 0.3 + i * 11 * k + r(i) * 6, y = hy * 0.6 - (i % 3) * 7 * k; b.stroke([[x - 5 * k, y - 2 * k], [x - 2 * k, y - 3 * k], [x, y], [x + 2.4 * k, y - 3.4 * k], [x + 5 * k, y - 2 * k]], 1.4 * k, INK); }
  // the mountain with snow on it
  const mx = w * (h > w ? 0.1 + r(3) * 0.14 : 0.14 + r(3) * 0.12), mw = k * (170 + r(4) * 60), mh = k * (84 + r(5) * 34); b.shape([[mx - mw, hy + 8, 1], [mx - mw * 0.42, hy - mh * 0.45], [mx - mw * 0.1, hy - mh, 1], [mx - mw * 0.02, hy - mh * 0.95], [mx + mw * 0.08, hy - mh, 1], [mx + mw * 0.42, hy - mh * 0.45], [mx + mw, hy + 8, 1]], m.far[0], { line: 1.3 * k, fade: m.far[1] });
  b.shape([[mx - mw * 0.1, hy - mh, 1], [mx - mw * 0.02, hy - mh * 0.95], [mx + mw * 0.08, hy - mh, 1], [mx + mw * 0.23, hy - mh * 0.72], [mx + mw * 0.17, hy - mh * 0.66, 1], [mx + mw * 0.1, hy - mh * 0.76], [mx + mw * 0.05, hy - mh * 0.58, 1], [mx - mw * 0.02, hy - mh * 0.74], [mx - mw * 0.1, hy - mh * 0.55, 1], [mx - mw * 0.14, hy - mh * 0.72], [mx - mw * 0.25, hy - mh * 0.64, 1]], '#fbf4e4', { line: 1.1 * k });
  ridge(b, w, hy - 22 * k, 16 * k, hy + 26 * k, seed, m.far[0], m.far[1], 1.2 * k);
  // its hill, wide enough to stand on, with a road up and trees about the foot
  const hw = cs * 128, foot = gy + 22 * k; b.shape([[cx - hw * 2, foot, 1], [cx - hw * 1.25, top + (foot - top) * 0.62], [cx - hw * 0.94, top + 2 * cs], [cx - hw * 0.8, top, 1], [cx + hw * 0.8, top, 1], [cx + hw * 0.96, top + 3 * cs], [cx + hw * 1.3, top + (foot - top) * 0.6], [cx + hw * 2.1, foot, 1]], n.season === 'snow' ? '#c4cfd8' : m.hill[0], { line: 1.5 * k, fade: m.hill[1] });
  // drawn by itself first, so that the evening can fall on it and not on the sky behind
  const z = cs * d, q = canvas(250 * z, 185 * z), kc = q.getContext('2d')!; kc.scale(z, z); kc.translate(125, 180); keep(new Brush(kc), n.step !== 0 && n.step !== 3, seed, clamp(1.1 / cs, 0.9, 2));
  if (m.dim > 0.2) { kc.globalCompositeOperation = 'source-atop'; const e = kc.createLinearGradient(-70, -120, 60, 0); e.addColorStop(0, `${m.shade}00`); e.addColorStop(1, m.shade); kc.globalAlpha = m.dim * 1.3; kc.fillStyle = e; kc.fillRect(-125, -180, 250, 185); }
  g.drawImage(q, cx - 125 * cs, top + 2 * cs - 180 * cs, 250 * cs, 185 * cs);
  for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, x = cx + side * hw * (0.62 + r(i + 20) * 0.75), y = top + Math.max(3, (Math.abs(x - cx) / hw - 0.9) * (foot - top) * 0.9) + 3 * cs; g.save(); g.translate(x, y + 4 * cs); tree(b, cs * (24 + r(i + 40) * 14), i % 4 === 1 ? leaf : green, i % 4 !== 1 || pine, i + seed, clamp(1.1 * k, 0.8, 1.6)); g.restore(); }
  mist(b, w * 0.1, hy + 1 * k, w * 0.46, 7 * k, 3, m.mist, seed + 2); mist(b, w * 0.95, hy + 5 * k, w * 0.4, 7 * k, 2, m.mist, seed + 5);
}

/** A wet day or a white one, laid over a picture whose sky ends at `hy`. */
export function dull(b: Brush, w: number, h: number, hy: number, k: number, sky: Sky, haze: string, seed: number): void {
  const g = b.c; if (sky === 'clear') return; g.save();
  if (sky === 'rain') { // low cloud over the sun, and the colour gone out of everything
    mist(b, w * 0.24, hy * 0.1, w * 0.9, 12 * k, 4, '#56606e', seed); mist(b, w * 0.86, hy * 0.2, w * 0.8, 11 * k, 4, '#66707c', seed + 6); mist(b, w * 0.4, hy * 0.52, w * 0.5, 8 * k, 2, '#7d868e', seed + 9);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.5; g.fillStyle = '#7f90a2'; g.fillRect(0, 0, w, h);
  } else {
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, `${haze}00`); v.addColorStop(clamp(hy / h - 0.16, 0.02, 0.9), haze); v.addColorStop(clamp(hy / h + 0.07, 0.05, 0.95), haze); v.addColorStop(1, `${haze}00`); g.globalAlpha = 0.86; g.fillStyle = v; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    mist(b, w * 0.2, hy * 0.72, w * 0.7, 10 * k, 3, haze, seed); mist(b, w * 0.88, hy * 0.9, w * 0.7, 10 * k, 3, haze, seed + 3); mist(b, w * 0.4, hy + 24 * k, w * 0.6, 9 * k, 2, haze, seed + 5);
  }
  g.restore();
}
/** And what of it moves: thin lines of rain, or slow banks of fog. */
export function falls(g: CanvasRenderingContext2D, w: number, h: number, k: number, sky: Sky, t: number): void {
  if (sky === 'rain') for (const [col, a, lean, n] of [[INK, 0.5, 0.11, 70], ['#dfe6ea', 0.4, 0.18, 46]] as const) {
    g.beginPath(); for (let i = 0; i < n; i++) { const v = t * (1.5 + hash(i, 3)) + hash(i, 1) * 7, u = v - Math.floor(v), l = (0.07 + hash(i, 4) * 0.1) * h, x = hash(i, 5 + (Math.floor(v) % 17)) * w * 1.25, y = -l + u * (h + l * 2); g.moveTo(x - y * lean, y); g.lineTo(x - (y + l) * lean, y + l); }
    g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = 1.05 * k; g.stroke(); g.globalAlpha = 1;
  } else if (sky === 'fog') for (let i = 0; i < 5; i++) { const x = ((hash(i, 2) * 1.6 + t * 0.006 * (1 + hash(i, 3))) % 1.6) * w - w * 0.3, y = h * (0.3 + i * 0.12), l = w * (0.35 + hash(i, 4) * 0.3), z = (13 + hash(i, 5) * 10) * k; g.globalAlpha = 0.22; g.fillStyle = '#fbf6ea'; for (const [dx, dy, s] of [[0, 0, 1], [l * 0.24, z * 0.9, 0.7]]) { g.beginPath(); g.roundRect(x - (l * s) / 2 + dx, y + dy, l * s, z, z); g.fill(); } g.globalAlpha = 1; }
}

type Sprite = { c: HTMLCanvasElement; x: number; y: number; w: number; h: number; ox: number; oy: number; still?: boolean; seed: number };
export class Scene {
  /** Goes on the page: the still picture below, the moving one on top. */
  box = document.createElement('div'); private back = canvas(1, 1); private front = canvas(1, 1);
  private w = 0; private h = 0; private cover: Cover = [0, 0, 0]; private d = 1; private k = 1; private night: Tonight | null = null; private key = '';
  private sprites: Sprite[] = []; private fire: [number, number, number] = [0, 0, 1]; private flags: [number, number, number][] = [];
  /** Where the paper tags hang, and where each visitor can be tapped. */
  who: [number, number] = [0, 0]; mine: [number, number] = [0, 0]; spots: { id: string; x: number; y: number; w: number; h: number }[] = [];
  constructor() { this.box.className = 'painted'; this.box.append(this.back, this.front); }

  /** Paints it all again if anything has changed. */
  show(n: Tonight, w: number, h: number, dpr: number, cover: Cover): void {
    const key = JSON.stringify([n, w, h, dpr, cover]); if (key === this.key) return; this.key = key; this.night = n; this.w = w; this.h = h; this.cover = cover; this.d = Math.min(dpr, 3);
    for (const c of [this.back, this.front]) { c.width = w * this.d; c.height = h * this.d; }
    this.paint();
  }
  private sprite(draw: (b: Brush) => void, x: number, y: number, s: number, { flip = false, wide = 70, tall = 165, still = false } = {}): void {
    const m = MOODS[clamp(this.night!.step, 0, 5)], d = this.d, c = canvas(wide * 2 * s * d, (tall + 14) * s * d), g = c.getContext('2d')!;
    g.scale(s * d, s * d); g.translate(wide, tall); if (flip) g.scale(-1, 1); draw(new Brush(g));
    // warm on the side of the fire, blue on the other
    g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-atop'; const [fx, fy] = this.fire, dx = fx - x, far = clamp(Math.hypot(dx, (fy - y) * 1.5) / (190 * this.k), 0, 1), toward = dx >= 0 ? 1 : -1, W = wide * s, l = g.createLinearGradient(W - toward * 24 * s, 0, W + toward * 24 * s, 0);
    g.globalAlpha = m.dim * (0.65 + far * 0.9); l.addColorStop(0.1, m.shade); l.addColorStop(0.9, `${m.shade}00`); g.fillStyle = l; g.fillRect(0, 0, W * 2, (tall + 14) * s); g.globalAlpha = m.dim * far * 0.8; g.fillStyle = m.shade; g.fillRect(0, 0, W * 2, (tall + 14) * s);
    g.globalAlpha = 0.34 * (1 - far); const o = g.createLinearGradient(W + toward * 26 * s, 0, W - toward * 8 * s, 0); o.addColorStop(0, '#ff9a3c'); o.addColorStop(1, '#ff9a3c00'); g.fillStyle = o; g.fillRect(0, 0, W * 2, (tall + 14) * s);
    this.sprites.push({ c, x, y, w: W * 2, h: (tall + 14) * s, ox: W, oy: tall * s, still, seed: hash(x, y) * 9 });
  }

  private paint(): void {
    const n = this.night!, { w, h } = this, tall = h > w, m = MOODS[clamp(n.step, 0, 5)], g = this.back.getContext('2d')!, b = new Brush(g), seed = n.seed * 7 + n.step, r = (i: number) => hash(i, seed), low = h - this.cover[0], side = w - this.cover[1], k = (this.k = tall ? Math.min(w / 390, low / 560) : h / 400);
    g.setTransform(this.d, 0, 0, this.d, 0, 0); this.sprites = []; this.spots = []; this.flags = [];
    const hy = tall ? low - Math.min(low * 0.5, 304 * k) : h * 0.44, gy = hy + 14 * k, leaf = LEAF[n.season], pine = n.season === 'summer' || n.season === 'dusk', green: [string, string, string] = n.season === 'snow' ? LEAF.snow : PINE;
    const near = clamp(n.step, 0, 5) / 5, cs = k * lerp(0.42, tall ? 1.36 : 0.94, near ** 1.25), cx = tall ? w * lerp(0.68, 0.56, near) : lerp(0.62, 0.56, near) * (this.cover[2] ? side * 1.22 : w);
    distance(b, { night: n, w, h, hy, k, cx, cs, dr: k * (tall ? 58 : 46) * lerp(1, 1.25, near), d: this.d });

    // the ground, dark towards you
    const edge: Poly = []; for (let i = 0; i <= 40; i++) edge.push([(i / 40) * w, gy + 12 * k + Math.sin(i * 0.31 + seed) * 5 * k + Math.sin(i * 0.8) * 1.5 * k]);
    const white = n.season === 'snow', L: [string, string] = white ? ['#dfe3e2', '#a9b4c4'] : m.land; b.poly([[-9, h + 9], ...edge, [w + 9, h + 9]], L[0], { line: 0, fade: L[1] }); b.line(edge, 1.6 * k);
    const fx = tall ? w * 0.5 : side * 0.5, fy = tall ? low - 62 * k : h * 0.83; this.fire = [fx, fy, k * (tall ? 1.05 : 1)];
    const path = bend([[w * 0.36, gy + 14 * k], [w * 0.3, gy + 44 * k], [w * 0.16, gy + 80 * k], [-20, gy + 116 * k], [-20, gy + 160 * k], [w * 0.2, gy + 108 * k], [w * 0.4, gy + 56 * k], [w * 0.4, gy + 14 * k]] as P[]); b.poly(path, white ? '#cbc6bc' : '#d9bd8a', { line: 1.1 * k, fade: white ? '#b0aeb0' : '#b89a68' });
    for (let i = 0; i < 70; i++) { const y = gy + 26 * k + r(i + 200) ** 1.4 * (h - gy), x = r(i + 300) * w, z = k * lerp(0.5, 1.5, (y - gy) / (h - gy)); if (Math.hypot(x - fx, (y - fy) * 2) < 70 * k) continue; for (const q of [-3, 0, 3]) b.stroke([[x + q * 0.4 * z, y], [x + q * z, y - (q ? 5 : 8) * z]], 1.2 * z, white ? '#6f7f8e' : INK); }
    // the rest of your army is camped behind, a little fire to every few tents
    const tents = clamp(Math.round(n.men / 42), 3, 26), rows = tall ? 3 : 2; for (let i = 0; i < tents; i++) { const row = i % rows, y = gy + (20 + row * 15) * k, x = w * (0.46 + 0.56 * ((Math.floor(i / rows) + 0.5 + (row % 2) * 0.4) / Math.ceil(tents / rows))) + (r(i) - 0.5) * 8 * k, z = k * (0.24 + row * 0.07); g.save(); g.translate(x, y); g.scale(z, z); People.tent(b); g.restore(); if (i % 3 === 0) { g.fillStyle = '#ffb347'; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x - 13 * k, y + 2 * k, 10 * k, 4 * k, 0, 0, 7); g.fill(); g.globalAlpha = 1; b.shape([[x - 16 * k, y + 2 * k], [x - 13 * k, y - 8 * k, 1], [x - 10 * k, y + 2 * k]], '#f28a2e', { line: 0.9 * k }); } }
    // evening comes down over all of it but what the fire lights
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = m.dim * 0.9; const v = g.createRadialGradient(fx, fy, 60 * k, fx, fy, Math.max(w, h) * 0.55); v.addColorStop(0, `${m.shade}00`); v.addColorStop(0.75, m.shade); g.fillStyle = v; g.fillRect(0, gy, w, h); g.restore();
    dull(b, w, h, hy, k, n.sky, m.mist, seed);

    this.people(n, tall, fx, fy, tall ? k : Math.min(k, side / 520), seed);
    // close to you: a tree on the left, leaning in
    g.save(); g.translate(tall ? -6 : -10, tall ? hy * 0.13 : -4 * k); bough(b, (tall ? 1.05 : 1.15) * k, pine || white ? green : leaf, pine || white, seed); g.restore();
    // the grain of the block, and the edge of the paper
    g.save(); g.globalAlpha = 0.05; g.fillStyle = INK; for (let y = 0; y < h; y += 2.6) { const o = hash(Math.round(y), 5); g.globalAlpha = 0.01 + o * 0.035; g.fillRect(0, y, w, 0.8); } g.restore();
  }

  /** Visitors come up the road on the left. Your own men have the fire, and your captain his curtain. */
  private people(n: Tonight, tall: boolean, fx: number, fy: number, k: number, seed: number): void {
    const z = k * (tall ? 1 : 0.98), at = (dx: number, dy: number): [number, number] => [fx + dx * k, fy + dy * k], wide = tall ? 1 : 1.2;
    const put = (draw: (b: Brush) => void, dx: number, dy: number, s: number, o: { flip?: boolean; wide?: number; tall?: number; still?: boolean } = {}) => this.sprite(draw, ...at(dx, dy), z * s, o);
    put((b) => People.curtain(b, 176, 74), 132 * wide, -62, 0.9, { wide: 105, tall: 100, still: true });
    this.flags = [[...at(tall ? 0 : 8, -72), 0.94]].map(([x, y, s]) => [x, y, s * z] as [number, number, number]);
    if (n.horses) put(People.horse, tall ? 160 : 208, -46, 0.78, { flip: true, wide: 80, tall: 125, still: true });
    put(People.spears, tall ? 52 : 60, -60, 0.72, { still: true, wide: 40 });
    put((b) => People.armour(b, true), tall ? 108 : 122, -22, 1, { flip: true, wide: 60, tall: 140 });
    put(People.kegs, tall ? 168 : 196, 2, 0.8, { still: true, wide: 40, tall: 70 });
    if (n.captain) put(People.GUESTS.captain, tall ? 74 : 80, -36, 0.92, { flip: true });
    // those you took on stand with your men; the others wait to hear
    const guests = n.guests.slice(0, 3), px = tall ? [-163, -115, -66] : [-206, -150, -92];
    guests.forEach((id, i) => { const draw = People.GUESTS[id]; if (!draw) return; const dx = px[i], dy = [-14, -34, -18][i]; if (id === 'herd') put(People.horse, dx - 26, dy - 16, 0.78, { wide: 80, tall: 125, still: true }); put(draw, dx, dy, 0.98); const [x, y] = at(dx, dy); this.spots.push({ id, x: x - 23 * z, y: y - 124 * z, w: 46 * z, h: 130 * z }); });
    if (n.joined && People.GUESTS[n.joined]) { if (n.joined === 'herd') put(People.horse, -112, -34, 0.78, { wide: 80, tall: 125, still: true }); put(People.GUESTS[n.joined], -72, -16, 0.98); }
    this.who = [guests.length ? at((px[0] + px[2]) / 2, 0)[0] : 0, at(0, -164)[1]]; this.mine = at(tall ? 112 : 124, -148);
    const kinds = n.kinds.length ? n.kinds : ['spear'], sit = (i: number, dx: number, dy: number, flip: boolean) => put((b) => People.sitter(b, kinds[i % kinds.length], i + seed), dx, dy, 1.02, { flip, tall: 115, wide: 55 });
    const seats: [number, number, boolean][] = tall ? [[-34, -18, false], [44, -10, true], [-70, 32, false], [72, 34, true], [-122, 46, false], [124, 48, true]] : [[-40, -12, false], [46, -8, true], [-88, 18, false], [92, 20, true], [-140, 32, false], [142, 34, true]];
    seats.slice(0, clamp(Math.ceil(n.men / 90), 2, 6)).forEach(([dx, dy, f], i) => sit(i, dx, dy, f));
    this.sprites.sort((a, b) => a.y - b.y);
  }

  /** The part that moves. */
  draw(time: number): void {
    const n = this.night; if (!n) return; const g = this.front.getContext('2d')!, d = this.front.width / this.w, b = new Brush(g), [fx, fy, s] = this.fire; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h);
    const beat = Math.sin(time * 7) * 0.5 + Math.sin(time * 11.3) * 0.3 + Math.sin(time * 17) * 0.2;
    for (const [r, a] of [[118, 0.13], [84, 0.17], [50, 0.24]]) { g.globalAlpha = a; g.fillStyle = '#ffb04a'; g.beginPath(); g.ellipse(fx, fy + 2 * s, (r + beat * 3) * s, (r + beat * 3) * s * 0.36, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
    for (const [x, y, z] of this.flags) this.banner(b, x, y, z, time);
    let lit = false; for (const p of this.sprites) { if (!lit && p.y > fy) { lit = true; this.flames(b, fx, fy, s, time); } const up = p.still ? 0 : Math.sin(time * 1.6 + p.seed) * 0.008; g.fillStyle = 'rgba(30,26,54,.3)'; g.beginPath(); g.ellipse(p.x + (p.x - fx) * 0.05, p.y + 1, Math.min(p.w * 0.24, 40 * s), 5 * s, 0, 0, 7); g.fill(); g.drawImage(p.c, p.x - p.ox, p.y - p.oy * (1 + up), p.w, p.h * (1 + up)); }
    if (!lit) this.flames(b, fx, fy, s, time);
    if (n.sky === 'clear') this.air(g, n, time); else falls(g, this.w, this.h, clamp(this.k, 0.8, 1.6), n.sky, time);
  }
  private banner(b: Brush, x: number, y: number, z: number, t: number): void {
    const wave = (q: number) => Math.sin(t * 2.2 + q * 3 + x) * 3 * q, L: Poly = [], R: Poly = []; for (let i = 0; i <= 8; i++) { const q = i / 8; L.push([x + 2 * z + wave(q) * 0.3 * z, y - (150 - q * 92) * z]); R.unshift([x + (24 + wave(q)) * z, y - (150 - q * 92) * z + wave(q) * 0.4 * z]); }
    b.poly([[x - 1.4 * z, y], [x + 1.4 * z, y], [x + 1.2 * z, y - 158 * z], [x - 1.2 * z, y - 158 * z]], '#3a3444', { line: 0.8 * z }).poly([...L, ...R], '#34578a', { line: 1.3 * z }).stroke([[x - 2 * z, y - 151 * z], [x + 25 * z, y - 151 * z]], 2.2 * z).crest(x + 13 * z, y - 128 * z, 7.4 * z, '#f4ead2').dot(x, y - 160 * z, 3 * z, '#e8b23c', 1);
  }
  private flames(b: Brush, x: number, y: number, s: number, t: number): void {
    const g = b.c; for (let i = 0; i < 6; i++) { const q = (t * 0.16 + i / 6) % 1, r = (3 + q * 13) * s, X = x + (Math.sin(t * 0.7 + i * 2 + q * 4) * 8 + q * 24) * s, Y = y - (52 + q * 110) * s; g.globalAlpha = 0.34 * Math.min(1, q * 6) * (1 - q); g.fillStyle = '#fbf1da'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.arc(X + r * 0.8, Y + r * 0.3, r * 0.7, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.save(); g.translate(x, y); g.scale(s, s); People.hearth(b);
    const tongue = (k: number, colour: string, line: number, p: number) => { const f = (i: number) => Math.sin(t * (6 + i * 1.3) + i * 2 + p) * 2.6 * k; b.shape([[-17 * k, -9], [-21 * k, -21 * k - 5 + f(1)], [-15 * k + f(2), -37 * k - 5 + f(3), 1], [-8 * k, -25 * k - 5], [-7 * k + f(4), -45 * k - 5], [2 * k + f(5) * 1.4, -62 * k - 5 + f(6) * 1.5, 1], [6 * k, -40 * k - 5], [9 * k, -27 * k - 5], [16 * k + f(7), -42 * k - 5 + f(8), 1], [20 * k, -21 * k - 5 + f(9)], [16 * k, -9], [0, -4]], colour, { line }); };
    tongue(1, '#d8402c', 1.6, 0); tongue(0.76, '#f2902e', 0, 1); tongue(0.48, '#ffdf7a', 0, 2);
    b.shape([[-26, 3], [-16, -5], [-8, -1], [4, -5], [14, -2], [25, 2], [14, 7], [-12, 7]], '#6a4530', { line: 1.3 }); g.restore();
    for (let i = 0; i < 9; i++) { const q = (t * (0.22 + hash(i) * 0.2) + hash(i, 2)) % 1, X = x + (Math.sin(t * 1.3 + i * 2) * 10 + (hash(i, 3) - 0.5) * 50 * q) * s, Y = y - (30 + q * 130) * s, z = 1.8 * s * (1 - q); b.poly([[X, Y - z * 1.6], [X + z, Y], [X, Y + z * 1.6], [X - z, Y]], q < 0.5 ? '#ffd873' : '#f2802e', { line: 0 }); }
  }
  /** Petals, leaves, snow or fireflies. */
  private air(g: CanvasRenderingContext2D, n: Tonight, t: number): void {
    const { w, h, k } = this, c = { spring: '#f7c4d0', autumn: '#e07a2c', snow: '#ffffff', summer: '#e9f08a', dusk: '#e9f08a' }[n.season], fly = n.season === 'summer' || n.season === 'dusk', many = n.season === 'snow' ? 46 : fly ? 14 : 20;
    for (let i = 0; i < many; i++) {
      const a = hash(i, 11), q = hash(i, 12); if (fly) { const x = (a + Math.sin(t * 0.3 + i) * 0.04) * w, y = h * (0.46 + q * 0.4) + Math.sin(t * 0.9 + i * 3) * 9 * k; g.globalAlpha = clamp(Math.sin(t * 1.6 + i * 2.4), 0, 1) * 0.9; g.fillStyle = c; g.beginPath(); g.arc(x, y, 1.8 * k, 0, 7); g.fill(); g.globalAlpha *= 0.25; g.beginPath(); g.arc(x, y, 5 * k, 0, 7); g.fill(); continue; }
      const u = (t * (0.035 + q * 0.04) + a) % 1, x = ((hash(i, 13) + u * 0.35 + Math.sin(t * 0.8 + i) * 0.02) % 1) * w, y = u * h, z = (n.season === 'snow' ? 1.2 + q * 1.6 : 2.6 + q * 1.6) * k; g.globalAlpha = 0.92; g.save(); g.translate(x, y); g.rotate(t * (0.6 + q) + i); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, z, n.season === 'snow' ? z : z * 0.55, 0, 0, 7); g.fill(); if (n.season !== 'snow') { g.strokeStyle = INK; g.lineWidth = 0.6; g.stroke(); } g.restore();
    }
    g.globalAlpha = 1;
  }
}
/** A visitor from the waist up, for a card. */
export function portrait(id: string, size: number, back: string): HTMLCanvasElement {
  const c = canvas(size * 3, size * 3), g = c.getContext('2d')!; g.scale(3, 3); g.fillStyle = back; g.fillRect(0, 0, size, size); g.fillStyle = 'rgba(247,236,208,.32)'; g.beginPath(); g.arc(size * 0.5, size * 0.52, size * 0.38, 0, 7); g.fill();
  const z = size / 76; g.translate(size * 0.47, size * 0.97 + 48 * z); g.scale(z, z); People.GUESTS[id]?.(new Brush(g)); return c;
}
