// What the menus are made of: paper, wood, cloth and seals, cut with the same brush as the pictures. Each is a small drawing that the
// page stretches round a button or a box (border-image), so nothing on the screen is a plain rectangle.
import { hash } from '../util.ts';
import { Brush, INK, type P, type Poly } from './brush.ts';

const sheet = (w: number, h: number, draw: (b: Brush, c: CanvasRenderingContext2D) => void): string => {
  const e = document.createElement('canvas'), k = 3; e.width = w * k; e.height = h * k; const c = e.getContext('2d')!; c.scale(k, k); draw(new Brush(c), c); return `url(${e.toDataURL()})`;
};
/** Once round a box, never quite straight. `rough`: how far it strays. */
function edge(w: number, h: number, m: number, rough: number, seed: number, step = 7): Poly {
  const p: Poly = [], n = (i: number) => (hash(i, seed) - 0.5) * rough, a = Math.round((w - m * 2) / step), b = Math.round((h - m * 2) / step);
  for (let i = 0; i < a; i++) p.push([m + (i / a) * (w - m * 2), m + n(i)]);
  for (let i = 0; i < b; i++) p.push([w - m + n(i + 50), m + (i / b) * (h - m * 2)]);
  for (let i = 0; i < a; i++) p.push([w - m - (i / a) * (w - m * 2), h - m + n(i + 100)]);
  for (let i = 0; i < b; i++) p.push([m + n(i + 150), h - m - (i / b) * (h - m * 2)]);
  return p;
}
const fibres = (c: CanvasRenderingContext2D, w: number, h: number, colour: string, n: number, seed: number) => { c.save(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = colour; for (let i = 0; i < n; i++) { const x = hash(i, seed) * w, y = hash(i, seed + 1) * h, a = hash(i, seed + 2) * 6.3, l = 3 + hash(i, seed + 3) * 9; c.lineWidth = 0.4 + hash(i, seed + 4) * 0.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6 + 1.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } c.restore(); };
const grain = (c: CanvasRenderingContext2D, w: number, h: number, colour: string, seed: number) => { c.save(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = colour; for (let y = 3; y < h; y += 4.2) { c.lineWidth = 0.5 + hash(y, seed) * 0.9; c.beginPath(); const o = hash(y, seed + 1) * 6; for (let x = 0; x <= w; x += 6) c.lineTo(x, y + Math.sin(x * 0.05 + o) * 1.6 + Math.sin(x * 0.13 + o * 2) * 0.7); c.stroke(); } c.restore(); };
/** Paper: thick, with fibres in it, and a second line of ink inside the first. */
const paper = (seed: number, colour: string, ruled: boolean) => sheet(120, 120, (b, c) => {
  const p = edge(120, 120, 3.4, 1.7, seed); b.poly(p, colour, { line: 0 }); fibres(c, 120, 120, 'rgba(140,108,60,.07)', 40, seed); fibres(c, 120, 120, 'rgba(255,255,255,.22)', 24, seed + 9); b.line(p, 2.1, INK, true);
  if (ruled) b.line(edge(120, 120, 9, 0.7, seed + 3), 0.9, '#8d6f45', true);
});
/** A wooden board: grain along it, darker at the bottom, a peg at each end. */
const board = (seed: number, colour: string, low: string, line: string) => sheet(120, 60, (b, c) => { const p = edge(120, 60, 3, 1.5, seed, 9); b.poly(p, colour, { line: 0, fade: low }); grain(c, 120, 60, line, seed); b.line(p, 2, INK, true).stroke([[7, 6], [60, 5], [113, 6.4]] as P[], 0.9, 'rgba(255,240,200,.5)'); });
/** A seal pressed on with red ink: not every bit of it takes. */
const seal = (seed: number, colour: string, low: string) => sheet(120, 60, (b, c) => { const p = edge(120, 60, 3, 2.4, seed, 6); b.poly(p, colour, { line: 0, fade: low }); fibres(c, 120, 60, 'rgba(255,214,170,.1)', 26, seed); b.line(p, 2, INK, true).line(edge(120, 60, 7.4, 0.8, seed + 2), 1.1, 'rgba(255,236,200,.75)', true); });

/** Hands them to the stylesheet. Only the woodblock look wears them. */
export function dress(): void {
  const s = document.body.style, set = (k: string, v: string) => s.setProperty(`--${k}`, v);
  set('sheet', paper(3, '#f7ecd0', true)); set('slip', paper(11, '#f7ecd0', false)); set('dark', sheet(120, 60, (b, c) => { const p = edge(120, 60, 2.4, 2, 5, 6); b.poly(p, INK, { line: 0 }); fibres(c, 120, 60, 'rgba(255,240,210,.1)', 40, 4); }));
  set('board', board(7, '#d9ab6b', '#bf8a4c', 'rgba(120,74,34,.34)')); set('seal', seal(13, '#d24a32', '#b4351f')); set('gold', board(17, '#f4c24a', '#dd9f2c', 'rgba(150,90,20,.25)')); set('blue', board(19, '#3f6b9c', '#2a4a74', 'rgba(16,30,60,.35)'));
}
