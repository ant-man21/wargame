// The pixel look: a low-resolution picture blown up in whole pixels, seen from above at a slant, every sprite drawn in code.
import { type Land, type PropKind, ground as bare, height, land, roadD, streamD, streamY } from '../land.ts';
import type { Kind } from '../units.ts';
import { type Fallen, type Man, type Sim } from '../sim.ts';
import type { Fx } from './fx.ts';
import { type Cam, type Look, pose } from './look.ts';
import { Px, col, shade, tone } from './px.ts';
import { type Pt, clamp, hash, rng } from '../util.ts';

const PM = 4; // art pixels a metre
const DEEP = 0.62, UP = 0.75; // how far a metre of depth and of height go on screen
const INK = '#1d1830', SKIN = '#f0b88a', STEEL = '#f2f6fa', WOOD = '#b87a44', GOLD = '#ffd24a', CREAM = '#fff3dc', LACQ = '#3b3350', STRAW = '#efc45c';
const CLAN = [{ c: '#3f74dc', d: '#2a4aa4', l: '#7fb0ff' }, { c: '#e0473c', d: '#a32a3c', l: '#ff8a6a' }];
type View = 'n' | 's' | 'e';
/** One drawing of a man: where his legs are, how far he bobs up, what his weapon does, kneeling, leaning back. */
type Arm = 'up' | 'low' | 'back' | 'hit' | 'load' | 'cheer';
type Frame = { leg?: number; bob?: number; arm?: Arm; kneel?: boolean; lean?: number; gallop?: number };
const FRAMES: Record<string, Frame> = {
  stand: {}, breath: { bob: -1 }, walk0: { leg: 1 }, walk1: { bob: 1 }, walk2: { leg: -1 }, walk3: { bob: 1 },
  low0: { leg: 1, arm: 'low' }, low1: { bob: 1, arm: 'low' }, low2: { leg: -1, arm: 'low' }, low3: { bob: 1, arm: 'low' },
  ready: { arm: 'low' }, sway: { arm: 'low', bob: -1 }, kneel: { arm: 'low', kneel: true }, load: { arm: 'load', bob: -1 }, load2: { arm: 'load' }, back: { arm: 'back', lean: 1 }, hit: { arm: 'hit', lean: -1 }, cheer: { arm: 'cheer', bob: 2 }, cheer2: { arm: 'cheer', bob: -1 }, reel: { lean: 2, bob: -1 }, sink: { lean: 3, kneel: true },
};
type Thing = { x: number; y: number; h: number; s: Sprite; side?: number };
type Sprite = { img: HTMLCanvasElement; ox: number; oy: number };
const W = 46, H = 46, CX = 21, BY = 34; // sprite box and where the feet are

const line = (p: Px, x0: number, y0: number, x1: number, y1: number, c: string, w = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) p.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, c); };

function hat(p: Px, kind: Kind, v: View, x: number, y: number, c: (typeof CLAN)[0]): void {
  if (kind === 'sword' || kind === 'horse' || kind === 'general' || kind === 'guard' || kind === 'ranger') { // helmet with a crest
    p.rect(x - 4, y, 9, 2, c.d); p.rect(x - 3, y - 3, 7, 4, LACQ); p.rect(x - 2, y - 4, 5, 1, LACQ); p.rect(x - 2, y - 3, 2, 1, '#6a5f86');
    if (v !== 'n') p.rect(x - 1, y - 2, 3, 1, GOLD);
    const k = kind === 'general' ? 2 : 0;
    for (const s of v === 'e' ? [1] : [-1, 1]) { const a = v === 'e' ? 1 : 3; p.rect(x + s * a, y - 5, 1, 2, GOLD); p.rect(x + s * (a + 1), y - 7 - k, 1, 3 + k, GOLD); }
    return;
  }
  const [l, m, d] = kind === 'spear' ? ['#6a5f86', LACQ, '#2a2440'] : kind === 'gun' ? [c.l, c.c, c.d] : ['#ffe08a', STRAW, '#c08f3c'];
  p.rect(x - 5, y, 11, 1, d); p.rect(x - 5, y - 1, 11, 1, m); p.rect(x - 4, y - 2, 9, 1, m); p.rect(x - 2, y - 3, 5, 1, m); p.rect(x - 1, y - 4, 3, 1, m); p.rect(x, y - 5, 1, 1, m);
  p.rect(x - 4, y - 1, 3, 1, l); p.rect(x - 3, y - 2, 2, 1, l); p.rect(x - 1, y - 3, 1, 1, l); p.rect(x + 3, y - 1, 3, 1, d); p.rect(x + 2, y - 2, 3, 1, d); p.rect(x + 2, y - 3, 1, 1, d);
}
function weapon(p: Px, kind: Kind, v: View, q: Arm, x: number, y: number): void {
  const low = q === 'low' || q === 'hit' || q === 'back', ext = q === 'hit' ? 4 : q === 'back' ? -4 : 0;
  if (q === 'cheer') y -= 5;
  if (kind === 'spear' || kind === 'guard' || kind === 'horse' || kind === 'general') {
    const L = kind === 'spear' || kind === 'guard' ? 17 : 14;
    if (!low) { line(p, x + 5, y + 4, x + 5, y - L, WOOD); p.rect(x + 5, y - L - 3, 1, 3, STEEL); }
    else if (v === 'e') { line(p, x - 3 + ext, y + 1, x + L + ext, y - 1, WOOD); p.rect(x + L + ext, y - 1, 4, 1, STEEL); }
    else if (v === 'n') { line(p, x + 4, y + 2, x + 3, y - L + 4 - ext, WOOD); p.rect(x + 3, y - L + 1 - ext, 1, 3, STEEL); }
    else { line(p, x - 4, y - 1, x - 3, y + L - 7 + ext, WOOD); p.rect(x - 3, y + L - 7 + ext, 1, 3, STEEL); }
  } else if (kind === 'sword') {
    if (q === 'hit') { if (v === 'e') { line(p, x + 3, y, x + 11, y + 2, STEEL); p.rect(x + 9, y - 4, 2, 2, STEEL); } else if (v === 'n') line(p, x + 3, y - 2, x + 7, y - 9, STEEL); else line(p, x - 3, y + 1, x - 8, y + 6, STEEL); }
    else if (q === 'back') { const s = v === 's' ? 1 : -1; line(p, x + 2 * s, y - 7, x + 9 * s, y - 13, STEEL); p.rect(x + 2 * s, y - 7, 2, 2, GOLD); }
    else { const s = v === 's' ? -1 : 1; line(p, x + 4 * s, y - 1, x + 7 * s, y - 9, STEEL); p.rect(x + 4 * s, y - 1, 1, 1, GOLD); line(p, x - 5 * s, y + 1, x - 6 * s, y + 4, LACQ); }
  } else if (kind === 'bow' || kind === 'ranger') {
    const s = v === 's' ? 1 : -1, b = x + (v === 'e' ? 5 : 5 * s), o = v === 'e' ? 1 : s;
    p.rect(b, y - 8, 1, 3, '#a8482f'); p.rect(b + o, y - 5, 1, 7, '#a8482f'); p.rect(b, y + 2, 1, 3, '#a8482f'); if (q === 'low' && v === 'e') { line(p, b - 3, y - 2, b + 4, y - 3, WOOD); p.rect(b + 4, y - 3, 2, 1, STEEL); } else if (low) p.rect(b - 2 * o, y - 3, 1, 2, CREAM);
  } else if (kind === 'gun') {
    if (q === 'load') { line(p, x + 4, y + 5, x + 5, y - 5, '#545c70'); p.rect(x + 4, y + 2, 1, 4, WOOD); line(p, x + 6, y - 9, x + 6, y - 4, CREAM); }
    else if (!low) { line(p, x + 4, y + 2, x + 5, y - 9, '#545c70'); p.rect(x + 4, y - 1, 1, 4, WOOD); }
    else if (v === 'e') { p.rect(x + 1, y - 2, 12, 1, '#545c70'); p.rect(x, y - 1, 5, 1, WOOD); } else if (v === 'n') { p.rect(x + 3, y - 11, 1, 9, '#545c70'); p.rect(x + 3, y - 3, 1, 4, WOOD); } else { p.rect(x - 3, y - 1, 1, 9, '#545c70'); p.rect(x - 3, y - 2, 1, 3, WOOD); }
  }
}
/** Shoulders up: shared by men on foot and in the saddle. (x, y) is the belt. */
function torso(p: Px, kind: Kind, v: View, q: Arm, x: number, y: number, c: (typeof CLAN)[0]): void {
  const rank = kind === 'sword' || kind === 'guard' || kind === 'ranger' || kind === 'horse' || kind === 'general', back = v === 'n';
  if (!back) weapon(p, kind, v, q, x, y - 3);
  p.rect(x - 3, y - 6, 7, 6, c.c); p.rect(x - 3, y - 6, 2, 5, c.l); p.rect(x + 2, y - 5, 2, 5, c.d); p.rect(x - 3, y - 1, 7, 1, rank ? GOLD : CREAM); p.rect(x - 3, y - 4, 7, 1, c.d);
  const sleeve = rank ? c.d : CREAM, high = q === 'cheer' || (q === 'back' && kind === 'sword');
  if (high) { for (const s of v === 'e' ? [0.4] : [-1, 1]) { const ax = x + (s < 0 ? -5 : v === 'e' ? 2 : 4); p.rect(ax, y - 9, 2, 5, sleeve); p.rect(ax, y - 11, 2, 2, SKIN); } }
  else if (v !== 'e') { for (const s of [-1, 1]) { const ax = x + (s < 0 ? -5 : 4), up = q === 'load' && s > 0 ? 2 : 0; p.rect(ax, y - 6, 2, 3, sleeve); p.rect(ax, y - 3 - up, 2, 2, SKIN); } } else { const f = q === 'hit' ? 2 : q === 'back' ? -1 : 0; p.rect(x, y - 5, 3 + Math.max(0, f), 3, sleeve); p.rect(x + 2 + f, y - 3, 3, 2, SKIN); }
  if (kind === 'general' && back) p.rect(x - 3, y - 6, 7, 8, GOLD), p.rect(x + 2, y - 6, 2, 8, '#d99a2c');
  p.rect(x - 2, y - 9, 5, 3, back ? '#3a2c34' : SKIN);
  if (v === 's') { p.rect(x - 1, y - 8, 1, 1, INK); p.rect(x + 2, y - 8, 1, 1, INK); } else if (v === 'e') { p.rect(x + 2, y - 8, 1, 1, INK); p.rect(x - 2, y - 9, 2, 3, '#3a2c34'); }
  hat(p, kind, v, x, y - 9, c);
  if (back) weapon(p, kind, v, q, x, y - 3);
}
function man(kind: Kind, side: number, v: View, frame: string): Sprite {
  const p = new Px(W, H), c = CLAN[side], rank = kind === 'sword' || kind === 'guard' || kind === 'ranger', { leg: k = 0, bob = 0, arm = 'up', kneel = false, lean = 0 } = FRAMES[frame];
  const tx = v === 'e' ? -lean : 0, ty = v === 'e' ? 0 : v === 'n' ? Math.sign(lean) : -Math.sign(lean) * 0.5;
  if (kind === 'horse' || kind === 'general') {
    const [a, b, d] = tone(kind === 'general' ? '#f3e8dc' : '#9a5c38', 1.1), mane = kind === 'general' ? '#c9b6a4' : '#3f2a2c', y = BY - bob, moving = /^(walk|low)/.test(frame), n = moving ? +frame.slice(-1) : 0;
    if (v === 'e') {
      // four legs through a gallop: stretched, landing, gathered, pushing off
      const L = moving ? [[-5, -3, 3, 5], [-2, -3, 2, 0], [3, 2, -3, -2], [1, -1, 0, 3]][n] : [0, 0, 0, 0], lift = moving ? [[1, 0, 0, 1], [0, 0, 0, 0], [0, 1, 1, 0], [0, 0, 1, 1]][n] : [0, 0, 0, 0];
      [-7, -4, 4, 7].forEach((lx, i) => { const fx = CX + lx + L[i]; line(p, CX + lx, y - 5, fx, BY - 2 - lift[i], d, 2); p.rect(fx, BY - 1 - lift[i], 2, 1, mane); });
      p.rect(CX - 8, y - 11, 17, 7, b); p.rect(CX - 7, y - 12, 15, 1, a); p.rect(CX - 8, y - 6, 17, 2, d); line(p, CX - 9, y - 11, CX - 11 - (moving ? 2 : 0), y - (moving ? 8 : 5), mane, 2);
      const nod = moving ? [1, 1, 0, -1][n] : frame === 'breath' ? 1 : 0, ny = y + nod;
      p.rect(CX + 7, ny - 16, 4, 7, b); p.rect(CX + 6, ny - 17, 2, 7, mane); p.rect(CX + 9, ny - 17, 6, 4, b); p.rect(CX + 9, ny - 17, 5, 1, a); p.rect(CX + 12, ny - 16, 1, 1, INK);
      p.rect(CX - 3, y - 12, 7, 3, c.d); p.rect(CX - 1, y - 11, 3, 5, LACQ);
    } else {
      const f = v === 's' ? 1 : -1;
      for (const s of [-1, 1]) p.rect(CX + (s < 0 ? -3 : 2), BY - 5, 2, 5 - (s * (k || (n === 1 ? 1 : n === 3 ? -1 : 0)) > 0 ? 2 : 0), d);
      p.rect(CX - 4, y - 12, 9, 8, b); p.rect(CX - 4, y - 12, 3, 6, a); p.rect(CX + 3, y - 11, 2, 7, d);
      if (f < 0) line(p, CX + (moving ? k : 0), y - 11, CX + (moving ? k * 2 : 0), y - 4, mane, 2); else { p.rect(CX - 2, y - 14, 5, 8, b); p.rect(CX - 1, y - 8, 3, 3, a); p.rect(CX, y - 14, 1, 5, mane); p.rect(CX - 2, y - 11, 1, 1, INK); p.rect(CX + 2, y - 11, 1, 1, INK); }
      p.rect(CX - 5, y - 13, 2, 5, c.d); p.rect(CX + 4, y - 13, 2, 5, c.d);
    }
    torso(p, kind, v, arm, CX - (v === 'e' ? 1 : 0) + tx, y - 12 + ty, c);
  } else {
    const leg = rank ? LACQ : CREAM, shin = rank ? '#5a5078' : c.d, y = BY - Math.max(-1, bob) + (kneel ? 2 : 0);
    if (kneel) { p.rect(CX - 4, BY - 2, 4, 2, shin); p.rect(CX + 1, BY - 4, 3, 2, leg); p.rect(CX + (v === 'e' ? 3 : 2), BY - 3, 2, 3, shin); }
    else for (const s of [-1, 1]) { const lx = v === 'e' ? CX - 1 + s * (k ? 3 * k : 1) : CX + (s < 0 ? -3 : 2), up = v !== 'e' && s * k > 0 ? 2 : v === 'e' && s * k > 0 ? 1 : 0; p.rect(v === 'e' ? CX - 1 + s * (k ? 2 * k : 1) : lx, y - 4 - (v === 'e' ? 0 : up), 2, 2 + (y < BY ? 1 : 0), leg); p.rect(lx, BY - 2 - up, 2, 2, shin); }
    p.rect(CX - 4 + tx * 0.5, y - 6, 9, 2, c.d); p.rect(CX - 4 + tx * 0.5, y - 6, 3, 2, c.c);
    torso(p, kind, v, arm, CX + tx, y - 6 + ty, c);
  }
  p.outline(INK);
  return { img: p.bake(), ox: CX, oy: BY };
}
function lying(kind: Kind, side: number): Sprite {
  const p = new Px(26, 14), c = CLAN[side];
  if (kind === 'horse' || kind === 'general') { p.oval(12, 7, 9, 4, tone('#8a5434')); p.rect(20, 4, 4, 3, '#8a5434'); }
  p.rect(6, 6, 8, 4, c.c); p.rect(6, 9, 8, 1, c.d); p.rect(2, 7, 4, 2, CREAM); p.rect(14, 6, 3, 3, SKIN); p.rect(17, 4, 2, 7, kind === 'bow' ? STRAW : LACQ);
  p.outline(INK);
  return { img: p.bake(), ox: 12, oy: 10 };
}
/** A flag in the wind, `n` 0..3. */
function flag(side: number, n: number): Sprite {
  const p = new Px(13, 27), c = CLAN[side];
  p.rect(3, 2, 1, 22, WOOD);
  for (let i = 0; i < 6; i++) { const y = 3 + Math.round(Math.sin(i * 1.05 - n * 1.571) * Math.min(1, i * 0.4)), dark = Math.sin(i * 1.05 - n * 1.571 + 1) < -0.2; p.rect(4 + i, y, 1, 10, dark ? c.d : c.c); p.rect(4 + i, y + 3, 1, 3, dark ? '#d8cbb4' : CREAM); }
  p.outline(INK);
  return { img: p.bake(), ox: 3, oy: 24 };
}
function prop(k: string, v: number): Sprite {
  const p = new Px(120, 130), x = 60, y = 118;
  const pad = (ax: number, ay: number, rx: number, ry: number, c: string) => { p.oval(ax, ay, rx, ry, tone(c, 1.1)); for (let i = 0; i < rx; i++) p.rect(ax - rx + 1 + hash(i, ax + v) * rx * 1.7, ay - ry * 0.6 + hash(i + 9, ay + v) * ry * 1.3, 2, 1, i % 2 ? shade(c, 0.3) : shade(c, -0.28)); };
  if (k === 'pine') { p.limb(x, y, x + 3, y - 14, 2.6, 1.8, tone('#8a5638')); p.limb(x + 3, y - 14, x - 1, y - 26, 1.8, 1, tone('#8a5638')); pad(x + 8, y - 16, 8, 4, '#2f8a58'); pad(x - 7, y - 20, 9, 4.5, '#2f8a58'); pad(x + 5, y - 25, 8, 4, '#3a9a5c'); pad(x - 1, y - 31, 8, 4.5, '#4aae62'); }
  else if (k === 'sakura') { p.limb(x, y, x + 1, y - 12, 2.4, 1.8, tone('#7a4a48')); p.limb(x, y - 9, x - 8, y - 17, 1.4, 1, tone('#7a4a48')); p.limb(x + 1, y - 9, x + 9, y - 17, 1.4, 1, tone('#7a4a48')); pad(x - 9, y - 19, 8, 6, '#f59ab6'); pad(x + 9, y - 19, 8, 6, '#f59ab6'); pad(x, y - 20, 9, 6, '#fbb4c8'); pad(x, y - 28, 10, 7, '#ffcad8'); }
  else if (k === 'rock') { p.oval(x, y - 3, 6, 4.5, tone('#9a9cae', 1.3)); p.oval(x + 5, y - 2, 3.5, 2.5, tone('#8688a0', 1.3)); p.rect(x - 4, y - 7, 5, 1, '#8fbf5a'); }
  else if (k === 'torii') { for (const s of [-1, 1]) { p.rect(x + 11 * s - 1, y - 24, 3, 24, '#e8482f'); p.rect(x + 11 * s + 1, y - 24, 1, 24, '#b02f30'); p.rect(x + 11 * s - 2, y - 3, 5, 3, LACQ); } p.rect(x - 14, y - 21, 29, 2, '#e8482f'); p.rect(x - 16, y - 28, 33, 3, '#e8482f'); p.rect(x - 18, y - 31, 37, 3, LACQ); p.rect(x - 19, y - 32, 3, 2, LACQ); p.rect(x + 17, y - 32, 3, 2, LACQ); p.rect(x - 1, y - 25, 3, 4, GOLD); }
  else if (k === 'house') { p.rect(x - 12, y - 11, 25, 11, '#fbeccb'); p.rect(x + 8, y - 11, 5, 11, '#dcc49c'); p.rect(x - 3, y - 9, 6, 9, '#7a4e36'); p.rect(x - 10, y - 8, 4, 4, '#7a4e36'); for (let i = 0; i < 12; i++) p.rect(x - 17 + i, y - 11 - i, 35 - i * 2, 1, i % 3 ? '#cf9f54' : '#b07f3c'); p.rect(x - 6, y - 24, 13, 2, '#8a5a34'); }
  else if (k === 'stake') { for (const a of [-7, -2, 3, 8]) line(p, x + a, y, x + a + 2, y - 8, WOOD, 2); p.rect(x - 9, y - 4, 20, 1, '#8a5a34'); }
  else if (k === 'lantern') { p.rect(x - 2, y - 2, 5, 2, '#8688a0'); p.rect(x - 1, y - 6, 3, 4, '#a4a6ba'); p.rect(x - 2, y - 10, 5, 4, '#ffd870'); p.rect(x - 4, y - 12, 9, 2, '#8688a0'); p.rect(x - 1, y - 13, 3, 1, '#8688a0'); }
  else if (k === 'castle') {
    for (let i = 0; i < 20; i++) p.rect(x - 38 + i * 0.5, y - i, 77 - i, 1, i % 4 === 0 ? '#8d8698' : '#a39cae'); for (let i = 0; i < 46; i++) p.rect(x - 34 + hash(i) * 66, y - 2 - Math.floor(hash(i, 2) * 4) * 4, 1, 3, '#7a7388');
    let by = y - 19; for (const [w, h] of [[52, 12], [40, 10], [29, 9], [18, 8]] as const) {
      p.rect(x - w / 2, by - h, w, h, '#fff8ea'); p.rect(x + w / 2 - 5, by - h, 5, h, '#e0d4cc'); p.rect(x - w / 2, by - 2, w, 1, '#8a5a34'); for (let i = -1; i <= 1; i++) p.rect(x + i * w * 0.28 - 1, by - h + 3, 3, 3, LACQ);
      by -= h; for (let i = 0; i < 6; i++) p.rect(x - w / 2 - 6 + i * 1.6, by - i, w + 12 - i * 3.2, 1, i === 0 ? '#2c3352' : i % 2 ? '#4a5680' : '#5d6c9c'); p.rect(x - w / 2 - 8, by - 1, 3, 1, '#4a5680'); p.rect(x + w / 2 + 5, by - 1, 3, 1, '#4a5680'); by -= 5;
    }
    p.rect(x - 5, by - 1, 11, 2, '#2c3352'); p.rect(x - 7, by - 4, 2, 4, GOLD); p.rect(x + 6, by - 4, 2, 4, GOLD);
  }
  p.outline(INK);
  return { img: p.bake(), ox: x, oy: y };
}

const X0 = -84, X1 = 84, Y0 = -112, Y1 = 150;
const upY = (y: number, h: number) => -y * PM * DEEP - h * PM * UP;
const TOP = Math.floor(upY(Y1, 18)), BOTTOM = Math.floor(upY(Y0, 1)); // the hills behind you are always higher than this

export class PixelLook implements Look {
  canvas = document.createElement('canvas');
  private c = this.canvas.getContext('2d', { alpha: false })!;
  private men = new Map<string, Sprite>(); private down = new Map<string, Sprite>(); private flags = [0, 1].map((side) => [0, 1, 2, 3].map((n) => flag(side, n)));
  private things: Thing[] = [];
  private ground!: HTMLCanvasElement; private bodies!: HTMLCanvasElement; private drawn = 0; private sim: Sim | null = null;
  private puffs: HTMLCanvasElement[][] = []; private shadow: HTMLCanvasElement[] = [];
  private w = 1; private h = 1; private dpr = 1; private k = 1; private vx = 0; private vy = 0; private last = 0;

  constructor() {
    this.canvas.style.imageRendering = 'pixelated';
    for (let r = 2; r <= 15; r++) this.puffs.push([0, 1, 2, 3].map((worn) => { // smoke: round, lit from the upper left, eaten away by a dither
      const p = new Px(r * 2 + 2, r * 2 + 2); p.oval(r + 1, r + 1, r, r * 0.86, ['#ffffff', '#f1ecf4', '#cfc6dc']);
      if (worn) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if ([0, 2, 3, 1][(y & 1) * 2 + (x & 1)] < worn) p.d[y * p.w + x] = 0;
      return p.bake();
    }));
    for (const w of [5, 9]) { const s = new Px(w * 2 + 1, 7); s.oval(w + 0.5, 3.5, w, 3, INK); this.shadow.push(s.bake()); }
  }
  private laid: Land | null = null;
  /** Draws up the land that was last laid down. It has pictures for the first map's things only; the rest borrow one or go without. */
  private place(): void {
    this.laid = land; this.things = []; this.sim = null; this.drawn = 0;
    const LIKE: Partial<Record<PropKind, string>> = { pine: 'pine', snowpine: 'pine', sakura: 'sakura', maple: 'sakura', oak: 'pine', rock: 'rock', torii: 'torii', house: 'house', tent: 'house', stake: 'stake', lantern: 'lantern', flag: 'flag' };
    const made = new Map<string, Sprite>(), get = (k: string, v: number) => { const id = k + v; if (!made.has(id)) made.set(id, prop(k, v)); return made.get(id)!; };
    for (const p of land.props) if (LIKE[p.kind] && Math.abs(p.x) < X1) this.things.push({ x: p.x, y: p.y, h: height(p.x, p.y), side: p.kind === 'flag' ? p.side ?? 0 : undefined, s: p.kind === 'flag' ? this.flags[0][0] : get(LIKE[p.kind]!, Math.floor(p.v * 3)) });
    this.things = this.things.filter((t) => !(Math.abs(t.x - 9) < 26 && t.y > 74));
    this.things.push({ x: 9, y: 84, h: height(9, 84), s: get('castle', 0) });
    this.paint();
  }
  /** Drawn the first time it's needed. */
  private sprite(kind: Kind, side: number, v: View, frame: string): Sprite { const id = kind + side + v + frame; let s = this.men.get(id); if (!s) this.men.set(id, (s = man(kind, side, v, frame))); return s; }
  private body(kind: Kind, side: number): Sprite { const id = kind + side; let s = this.down.get(id); if (!s) this.down.set(id, (s = lying(kind, side))); return s; }
  /** The land, once: every column from far to near, so near hills hide what's behind them. */
  private paint(): void {
    const w = (X1 - X0) * PM, h = BOTTOM - TOP, p = new Px(w, h), r = rng(5);
    const v2 = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
    const G = ['#58a64c', '#6cba50', '#86cc58', '#a4d866'].map(col), S = ['#e6c98a', '#d3ae70'].map(col), B = ['#2f7fc0', '#3f96d4', '#6cc0ea'].map(col), R = ['#dcb27c', '#cc9c66'].map(col), EDGE = col('#8a6a48'), BANK = col('#3a6fa8');
    const D = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let X = 0; X < w; X++) {
      const x = X0 + X / PM; let from = 0;
      for (let y = Y1; y >= Y0; y -= 0.34) {
        const hh = height(x, y), sy = Math.round(upY(y, hh)) - TOP; if (sy < from) continue;
        const sd = streamD(x, y) + (v2(x * 0.5, y * 0.5) - 0.5) * 1.4, rd = roadD(x, y) + (v2(x * 0.8, y * 0.8 + 50) - 0.5) * 1.4, up = (height(x, y + 1) - height(x, y - 1)) / 2, across = (height(x + 1, y) - height(x - 1, y)) / 2;
        for (let Y = from; Y <= Math.min(h - 1, sy); Y++) {
          const d = (D[(Y & 3) * 4 + (X & 3)] + 0.5) / 16 - 0.5;
          let c: number;
          if (hh > bare(x, y) + 0.05 || (land.wall !== null && Math.abs(y - land.wall) < 1.6 && land.gaps.every((g) => Math.abs(g.x - x) > g.w / 2))) c = R[Math.floor(y * 0.9) & 1];
          else if (land.stream && sd < land.stream.w) c = sd > land.stream.w - 0.7 && y > streamY(x) ? BANK : B[clamp(Math.floor(1.1 + (v2(x * 0.35, y * 1.1) - 0.5) * 2.4 + d * 0.5), 0, 1)];
          else if (sd < 3.9) c = EDGE; else if (sd < 5.4 + d) c = S[sd < 4.8 ? 0 : 1];
          else if (rd < 2.3 + d * 0.5) c = R[v2(x * 0.7, y * 0.9) + d * 0.3 > 0.6 ? 1 : 0];
          else c = G[clamp(Math.round(1.2 + (v2(x * 0.07, y * 0.09) - 0.5) * 2.6 + (v2(x * 0.3, y * 0.4) - 0.5) * 0.9 - up * 3.4 - across * 4 + d * 0.55), 0, 3)];
          p.d[Y * w + X] = c;
        }
        from = sy + 1;
      }
    }
    // tufts and flowers in little groups
    const spot = (x: number, y: number): [number, number] => [(x - X0) * PM, upY(y, height(x, y)) - TOP];
    for (let i = 0; i < 260; i++) {
      const cx = X0 + r() * (X1 - X0), cy = Y0 + r() * (Y1 - Y0), bloom = r() < 0.3, c = ['#ffffff', '#ffe066', '#ff9ab8'][Math.floor(r() * 3)];
      for (let j = 0; j < 4; j++) { const x = cx + (r() - 0.5) * 5, y = cy + (r() - 0.5) * 5; if (streamD(x, y) < 6 || roadD(x, y) < 3.4) continue; const [a, b] = spot(x, y); if (bloom) { p.rect(a, b, 1, 1, c); p.rect(a, b + 1, 1, 1, '#4a9444'); } else { p.rect(a - 1, b - 1, 1, 2, '#4a9444'); p.rect(a, b, 1, 1, '#3d8440'); p.rect(a + 1, b - 1, 1, 2, '#4a9444'); } }
    }
    this.ground = p.bake();
    this.bodies = document.createElement('canvas'); this.bodies.width = w; this.bodies.height = h;
  }
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; this.dpr = dpr; }
  project(x: number, y: number, h: number): [number, number] { const s = this.k / this.dpr; return [(x * PM - this.vx) * s, (upY(y, h) - this.vy) * s]; }

  pick(sx: number, sy: number): Pt {
    const s = this.k / this.dpr, x = (sx / s + this.vx) / PM, v = sy / s + this.vy; let y = -v / (PM * DEEP);
    for (let i = 0; i < 8; i++) y += (-(v + height(x, y) * PM * UP) / (PM * DEEP) - y) * 0.7;
    return { x, y };
  }

  draw(sim: Sim, fx: Fx, cam: Cam, time: number, part: number): void {
    if (this.laid !== land) this.place();
    const dt = clamp(time - this.last, 0, 0.05), g = this.c; this.last = time;
    this.k = Math.max(2, Math.round((Math.min(this.w, this.h) * this.dpr) / (Math.max(33, cam.span) * PM)));
    const w = Math.ceil((this.w * this.dpr) / this.k), h = Math.ceil((this.h * this.dpr) / this.k);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.canvas.style.width = `${(w * this.k) / this.dpr}px`; this.canvas.style.height = `${(h * this.k) / this.dpr}px`; }
    const ox = clamp(Math.round(cam.x * PM - w / 2), X0 * PM, X1 * PM - w), oy = clamp(Math.round(upY(cam.y, height(cam.x, cam.y)) - h / 2), TOP + 10, BOTTOM - h);
    this.vx = ox; this.vy = oy;
    if (this.sim !== sim) { this.sim = sim; this.drawn = 0; this.bodies.getContext('2d')!.clearRect(0, 0, this.bodies.width, this.bodies.height); }
    const put = (s: Sprite, x: number, y: number, flip = false) => { x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(s.img, -s.ox, y - s.oy); g.restore(); } else g.drawImage(s.img, x - s.ox, y - s.oy); };
    // the fallen are painted onto the ground once they've gone down
    const b = this.bodies.getContext('2d')!;
    for (; this.drawn < sim.fallen.length && sim.time - sim.fallen[this.drawn].t > 0.42; this.drawn++) { const f = sim.fallen[this.drawn], s = this.body(f.kind, f.side); b.drawImage(s.img, Math.round((f.x - X0) * PM) - s.ox, Math.round(upY(f.y, height(f.x, f.y)) - TOP) - s.oy); }
    g.drawImage(this.ground, X0 * PM - ox, TOP - oy); g.drawImage(this.bodies, X0 * PM - ox, TOP - oy);
    if (land.stream) for (let i = 0; i < 46; i++) { const x = X0 + ((hash(i) * 168 + time * (1.2 + hash(i, 2))) % 168), y = streamY(x) + (hash(i, 3) - 0.5) * 4.4; g.fillStyle = i % 3 ? '#9fdcf6' : '#ffffff'; g.fillRect(Math.round(x * PM - ox), Math.round(upY(y, height(x, y)) - oy), 2 + (i % 3), 1); }

    type Item = { y: number; x?: number; m?: Man; t?: Thing; p?: Fx['puffs'][0]; f?: Fallen };
    const all: Item[] = this.things.map((t) => ({ y: t.y, t }));
    for (const u of sim.units) if (u.state !== 'gone' && (!u.side || u.seen)) for (const m of u.men) all.push({ x: m.px + (m.x - m.px) * part, y: m.py + (m.y - m.py) * part, m });
    for (let i = this.drawn; i < sim.fallen.length; i++) all.push({ y: sim.fallen[i].y, f: sim.fallen[i] });
    for (const p of fx.puffs) all.push({ y: p.y - 0.5, p });
    all.sort((a, c) => c.y - a.y);
    g.globalAlpha = 0.28;
    for (const { m, x: mx, y: my } of all) if (m) { const big = m.u.kind === 'horse' || m.u.kind === 'general' ? 1 : 0, s = this.shadow[big]; g.drawImage(s, Math.round(mx! * PM - ox) - (big ? 7 : 4), Math.round(upY(my, height(mx!, my)) - oy) - 3); }
    g.globalAlpha = 1;
    const beat = (n: number, rate: number, seed: number) => ((Math.floor(time * rate + seed * n) % n) + n) % n, view = (f: number): View => (Math.abs(Math.cos(f)) > Math.abs(Math.sin(f)) * 1.1 ? 'e' : Math.sin(f) > 0 ? 'n' : 's');
    for (const { m, t, p, f, x: mx, y: my } of all) {
      if (t) put(t.side === undefined ? t.s : this.flags[t.side][beat(4, 6, t.x)], t.x * PM - ox, upY(t.y, t.h) - oy);
      else if (m) {
        const q = pose(m, sim, time, dt, part), v = view(m.f), x = mx! * PM - ox, y = upY(my, height(mx!, my)) - oy, seed = hash(m.id), k = m.u.kind, mounted = k === 'horse' || k === 'general';
        const step = Math.floor(q.walk * (mounted ? 0.55 : 0.75)) & 3, frame = q.cheer ? (beat(2, 5, seed * 2) ? 'cheer' : 'cheer2') : q.hit > 0.35 ? 'hit' : q.hit < -0.3 ? 'back' : m.hurt < 0.16 ? 'reel' : q.stride > 0.22 ? (q.level > 0.5 ? 'low' : 'walk') + step : q.kneel > 0.7 ? 'kneel' : k === 'gun' && q.level > 0.15 && q.level < 0.55 ? (beat(2, 3, seed * 2) ? 'load' : 'load2') : q.level > 0.5 ? (beat(5, 2, seed * 5) ? 'ready' : 'sway') : beat(4, 2, seed * 4) ? 'stand' : 'breath';
        const banner = seed < (k === 'general' ? 0.9 : 0.2), fl = this.flags[m.u.side][beat(4, 7, seed * 4)], up = mounted ? 11 : 2;
        if (banner && v !== 'n') put(fl, x + 1, y - up);
        put(this.sprite(k, m.u.side, v, frame), x, y, v === 'e' && Math.cos(m.f) < 0);
        if (banner && v === 'n') put(fl, x, y - up);
      } else if (f) { // going down
        const x = f.x * PM - ox, y = upY(f.y, height(f.x, f.y)) - oy, k = sim.time - f.t, v = view(f.f), flip = v === 'e' && Math.cos(f.f) < 0;
        if (k < 0.12) put(this.sprite(f.kind, f.side, v, 'reel'), x, y, flip); else if (k < 0.28) put(this.sprite(f.kind, f.side, v, 'sink'), x, y + 1, flip); else put(this.body(f.kind, f.side), x, y - (k < 0.34 ? 2 : 0));
      } else if (p) {
        const x = Math.round(p.x * PM - ox), y = Math.round(upY(p.y, p.h) - oy), life = p.t / p.T;
        if (p.kind === 'smoke' || p.kind === 'dust') { const r = clamp(Math.round(p.size * PM * (p.kind === 'dust' ? 0.5 : 0.85)), 2, 15), im = this.puffs[r - 2][clamp(Math.floor((life - 0.35) * 5), 0, 3)]; g.drawImage(im, x - r, y - r); }
        else if (p.kind === 'flash') { g.fillStyle = '#ffb02e'; g.fillRect(x - 3, y - 1, 7, 3); g.fillRect(x - 1, y - 3, 3, 7); g.fillStyle = '#fffbd0'; g.fillRect(x - 1, y - 1, 3, 3); }
        else if (p.kind === 'slash') { // the arc a blade leaves
          const a = Math.atan2(-p.vy, p.vx) + (p.seed > 0.5 ? 0.9 : -0.9) * (1 - life * 2), r = p.size * PM * 1.1; g.fillStyle = life > 0.5 ? '#c8d4f0' : '#ffffff';
          for (let i = -4; i <= 4; i++) { const e = a + i * 0.2, w = 4 - Math.abs(i) > 1 && life < 0.6 ? 2 : 1; g.fillRect(Math.round(x + Math.cos(e) * r), Math.round(y + Math.sin(e) * r * 0.8), w, w); }
        }
        else { g.fillStyle = p.kind === 'blot' ? '#8c2338' : p.kind === 'petal' ? '#ffb8cc' : p.kind === 'ember' ? '#ff9a3c' : p.kind === 'splash' ? '#e8f8ff' : '#fff2a8'; g.fillRect(x, y, p.kind === 'blot' ? 1 : 2, p.kind === 'petal' && Math.sin(time * 5 + p.seed * 20) > 0 ? 2 : 1); }
      }
    }
    for (const a of sim.shots) { const at = (k: number): [number, number] => [(a.x0 + (a.x1 - a.x0) * k) * PM - ox, upY(a.y0 + (a.y1 - a.y0) * k, a.h0 + (a.h1 - a.h0) * k + 4 * k * (1 - k) * a.T * a.T * 2.6) - oy], k = a.t / a.T, [x, y] = at(k), [u, v] = at(k - 0.05), l = Math.hypot(x - u, y - v) || 1; for (let i = 0; i < 5; i++) { g.fillStyle = a.fire ? (i < 2 ? '#fff2a0' : '#ff8a2c') : i < 1 ? '#ffffff' : '#5a3c2c'; g.fillRect(Math.round(x - ((x - u) / l) * i), Math.round(y - ((y - v) / l) * i), 1, 1); } }
  }
}
