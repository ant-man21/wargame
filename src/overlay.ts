// What's drawn over the battle: flags you can pull, the line under your finger, where everybody will stand.
import type { Cam, Look } from './looks/look.ts';
import type { LookId } from './campaign.ts';
import { drawBits, drawIcon } from './icons.ts';
import { type Sim, type Unit } from './sim.ts';
import { FIELD, height, land } from './land.ts';
import { type Spot, footprint } from './orders.ts';
import { STATS } from './units.ts';
import { type Pt, clamp, dist, hash } from './util.ts';

export const FACE: Record<LookId, { you: string; them: string; paper: string; ink: string; pick: string }> = {
  print: { you: '#2f5d8c', them: '#cf4630', paper: '#f7ecd0', ink: '#2b2433', pick: '#f2b632' }, diorama: { you: '#2756a6', them: '#b32a22', paper: '#fff4dc', ink: '#1c1a24', pick: '#ffd257' },
  pixel: { you: '#3f74dc', them: '#e0473c', paper: '#fff3dc', ink: '#1d1830', pick: '#ffd24a' }, yokai: { you: '#2f6fc4', them: '#5a2f86', paper: '#e4f4ff', ink: '#0b1030', pick: '#ffe07a' },
};
/** What the finger is drawing right now. */
export type Plan = { kind: 'line'; path: Pt[]; spots: Spot[] } | { kind: 'route'; units: Unit[]; path: Pt[]; foe: Unit | null };
/** `clear`: how many points at the top and the bottom the buttons cover. `watch`: only looking, so keep out of the way. */
export type Seen = { sim: Sim; cam: Cam; picked: Set<Unit>; plan: Plan | null; time: number; deploy: boolean; watch: boolean; clear: [number, number] };
type XY = [number, number];
const FW = 24, FH = 27;

export class Overlay {
  private c: CanvasRenderingContext2D; private w = 1; private h = 1; private d = 1;
  /** Where each flag was last drawn, so a finger can find it. */
  private at = new Map<Unit, XY>();
  id: LookId = 'print'; look!: Look;
  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.c = canvas.getContext('2d')!; }
  resize(w: number, h: number, d: number): void { this.w = w; this.h = h; this.d = d; this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); }
  private p(x: number, y: number, up = 0.15): XY { return this.look.project(x, y, height(x, y) + up); }

  /** The unit whose flag is under the finger. */
  flag(x: number, y: number, side: 0 | 1): Unit | null {
    let best: Unit | null = null, bd = 23;
    for (const [u, [fx, fy]] of this.at) if (u.side === side) { const d = Math.hypot((x - fx) * 1.05, y - fy); if (d < bd) { bd = d; best = u; } }
    return best;
  }
  /** How far the finger is from that flag. */
  off(u: Unit, x: number, y: number): number { const at = this.at.get(u); return at ? Math.hypot((x - at[0]) * 1.05, y - at[1]) : 1e9; }
  where(u: Unit): XY | null { return this.at.get(u) ?? null; }
  /** Or the unit whose men are. */
  men(q: Pt, units: Unit[], reach = 2.6): Unit | null {
    let best: Unit | null = null, bd = reach;
    for (const u of units) if (Math.hypot(u.cx - q.x, u.cy - q.y) < u.r + 4) for (const m of u.men) { const d = Math.hypot(m.x - q.x, m.y - q.y); if (d < bd) { bd = d; best = u; } }
    return best;
  }

  draw(s: Seen): void {
    const c = this.c, f = FACE[this.id]; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, this.w, this.h); c.lineJoin = c.lineCap = 'round';
    if (s.deploy && land.line < FIELD.north) this.border(f.ink, f.pick);
    const goal = s.sim.goal; if (!s.watch && (goal.kind === 'take' || goal.kind === 'keep') && s.sim.winner === null) this.aim(goal, s.sim.taken / (goal.kind === 'keep' ? goal.lose : goal.secs), f.ink, goal.kind === 'keep' ? f.you : f.pick, goal.kind === 'keep' ? f.them : f.you);
    // everybody's orders stay on the map, faintly, so you know what you told them
    if (!s.watch) for (const u of s.sim.units) if (u.side === 0 && u.state === 'ok' && u.men.length && !s.picked.has(u)) {
      if (u.order === 'move') this.brush([{ x: u.cx, y: u.cy }, { x: u.tx, y: u.ty }, ...u.path], f.pick, 3.5, true, 0.6);
      if (u.order === 'attack' && u.foe && u.contact < 0.1) this.brush([{ x: u.cx, y: u.cy }, { x: u.foe.cx, y: u.foe.cy }], f.them, 3.5, true, 0.6);
    }
    for (const u of s.picked) if (u.state === 'ok' && u.men.length) {
      this.box({ u, x: u.x, y: u.y, f: u.f, cols: u.cols }, f.pick, 0.2, f.pick, 2);
      if (u.order === 'move' && !s.plan) this.brush([{ x: u.cx, y: u.cy }, { x: u.tx, y: u.ty }, ...u.path], f.pick, 5, u.then ? null : true, 0.75);
      if (u.order === 'attack' && u.foe && !s.plan) this.brush([{ x: u.cx, y: u.cy }, { x: u.foe.cx, y: u.foe.cy }], f.them, 4, true, 0.6);
    }
    const p = s.plan;
    if (p?.kind === 'line') { for (const q of p.spots) { this.box(q, f.you, 0.42, f.paper, 2.4); this.nose(q, f.paper); } this.brush(p.path, f.pick, 9, null, 1); for (const q of p.spots) this.mark(q.u, this.p(q.x, q.y), f.you, f.paper); }
    if (p?.kind === 'route') {
      const u = p.units[0], from = { x: u.cx, y: u.cy }, away = p.path.findIndex((q) => dist(q, from) > 7); // one unit: straight out of its middle
      this.brush(p.units.length > 1 ? p.path : away < 0 ? [] : [from, ...p.path.slice(away)], p.foe ? f.them : f.pick, 11, p.foe ? null : true, 1);
      if (p.foe) this.ring(p.foe, f.them, s.time);
    }
    this.flags(s, f);
  }

  /** A line put down with a brush: wide where it starts, thin and dry where it ends. */
  private brush(way: Pt[], colour: string, wide: number, arrow: true | null, alpha: number): void {
    const pts: XY[] = [];
    for (let i = 0; i < way.length; i++) { const a = way[Math.max(0, i - 1)], b = way[i], n = i ? Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4)) : 1; for (let k = i ? 1 : 0; k <= (i ? n : 0); k++) { const q = this.p(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n); if (q[0] > -900) pts.push(q); } }
    if (pts.length < 2) return;
    const c = this.c, block = this.id === 'pixel'; c.globalAlpha = alpha;
    if (block) { // squares, in step with the big pixels
      for (const [col, g] of [[FACE.pixel.ink, 2], [colour, 0]] as const) { c.fillStyle = col; let left = 0; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay); for (; left < l; left += 13) { const x = Math.round((ax + ((bx - ax) * left) / l) / 3) * 3, y = Math.round((ay + ((by - ay) * left) / l) / 3) * 3; c.fillRect(x - 4 - g, y - 4 - g, 9 + g * 2, 9 + g * 2); } left -= l; } }
    } else {
      const L: XY[] = [], R: XY[] = [];
      pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (pts.length - 1), w = (wide / 2) * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.5 + 0.25) * 2.2)) * (0.86 + 0.28 * hash(i, 4)), nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w; L.push([q[0] + nx, q[1] + ny]); R.push([q[0] - nx, q[1] - ny]); });
      c.beginPath(); [...L, ...R.reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
      c.strokeStyle = FACE[this.id].ink; c.lineWidth = 2.6; c.stroke(); c.fillStyle = colour; c.fill();
    }
    if (arrow) { const [x, y] = pts[pts.length - 1], [a, b] = pts[Math.max(0, pts.length - 4)], t = Math.atan2(y - b, x - a), r = wide * 1.35; c.beginPath(); c.moveTo(x + Math.cos(t) * r * 1.3, y + Math.sin(t) * r * 1.3); c.lineTo(x + Math.cos(t + 2.3) * r, y + Math.sin(t + 2.3) * r); c.lineTo(x + Math.cos(t - 2.3) * r, y + Math.sin(t - 2.3) * r); c.closePath(); c.strokeStyle = FACE[this.id].ink; c.lineWidth = 2.6; c.stroke(); c.fillStyle = colour; c.fill(); }
    c.globalAlpha = 1;
  }
  /** The ground a unit takes up. */
  private box(s: Spot, fill: string, alpha: number, edge: string, wide: number): void {
    const [w, d] = footprint(s, s.u), c = this.c, co = Math.cos(s.f), si = Math.sin(s.f), at = (side: number, ahead: number) => this.p(s.x + si * side + co * ahead, s.y - co * side + si * ahead), g = STATS[s.u.kind].gap * 0.2;
    const q = [at(-w / 2 - g, d / 2 + g), at(0, d / 2 + g), at(w / 2 + g, d / 2 + g), at(w / 2 + g, -d / 2 - g), at(0, -d / 2 - g), at(-w / 2 - g, -d / 2 - g)];
    if (q.some(([x]) => x < -900)) return;
    c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.globalAlpha = alpha; c.fillStyle = fill; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = FACE[this.id].ink; c.lineWidth = wide + 2; c.stroke(); c.strokeStyle = edge; c.lineWidth = wide; c.stroke();
  }
  /** Which way they'll face. */
  private nose(s: Spot, colour: string): void {
    const [, d] = footprint(s, s.u), c = this.c, co = Math.cos(s.f), si = Math.sin(s.f), at = (side: number, ahead: number) => this.p(s.x + si * side + co * ahead, s.y - co * side + si * ahead), q = [at(-2.4, d / 2 + 1), at(0, d / 2 + 4.4), at(2.4, d / 2 + 1)];
    c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.strokeStyle = FACE[this.id].ink; c.lineWidth = 2; c.stroke(); c.fillStyle = colour; c.fill();
  }
  private ring(u: Unit, colour: string, time: number): void {
    const [x, y] = this.p(u.cx, u.cy), [x1] = this.p(u.cx + u.r + 2, u.cy), [, y1] = this.p(u.cx, u.cy - u.r - 2), c = this.c, k = 1 + 0.05 * Math.sin(time * 9);
    for (const [col, w] of [[FACE[this.id].ink, 7], [colour, 4]] as const) { c.beginPath(); c.ellipse(x, y, Math.abs(x1 - x) * k, Math.max(8, Math.abs(y1 - y)) * k, 0, 0, 7); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  }
  /** The place you have to take, and how much of the time you've had it. */
  private aim(g: { x: number; y: number; r: number }, had: number, ink: string, colour: string, mine: string): void {
    const c = this.c, round = (part: number, r: number) => { c.beginPath(); const n = Math.ceil(44 * part); for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - (i / n) * part * Math.PI * 2, [x, y] = this.p(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r); if (i) c.lineTo(x, y); else c.moveTo(x, y); } };
    round(1, g.r); c.globalAlpha = 0.16; c.fillStyle = colour; c.fill(); c.globalAlpha = 1;
    c.setLineDash([10, 8]); for (const [col, w] of [[ink, 6], [colour, 3]] as const) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } c.setLineDash([]);
    if (had > 0) { round(Math.min(1, had), g.r); for (const [col, w] of [[ink, 10], [mine, 7]] as const) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } }
  }
  /** Before it starts, you may stand this side of the line. */
  private border(ink: string, colour: string): void {
    const c = this.c; for (const [col, w] of [[ink, 5], [colour, 2.5]] as const) { c.beginPath(); let on = false; for (let x = -FIELD.x; x <= FIELD.x; x += 4) { const [a, b] = this.p(x, land.line + 3); if (a < -900) continue; if (on) c.lineTo(a, b); else c.moveTo(a, b); on = true; } c.setLineDash([9, 9]); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } c.setLineDash([]);
  }
  private mark(u: Unit, [x, y]: XY, colour: string, paper: string): void {
    const c = this.c; c.fillStyle = colour; c.fillRect(x - 11, y - 11, 22, 22); c.strokeStyle = FACE[this.id].ink; c.lineWidth = 1.5; c.strokeRect(x - 11, y - 11, 22, 22);
    if (this.id === 'pixel') drawBits(c, u.kind, Math.round(x) - 9, Math.round(y) - 9, 2, paper); else drawIcon(c, u.kind, x - 8, y - 8, 16, paper);
  }

  private flags(s: Seen, f: (typeof FACE)[LookId]): void {
    const c = this.c, pixel = this.id === 'pixel', print = this.id === 'print', up = pixel ? 7.5 : 6.2 * (1 - s.cam.tilt * 0.75); this.at.clear();
    const list = s.sim.units.filter((u) => u.state !== 'gone' && u.men.length && (!u.side || u.seen)).map((u) => ({ u, p: this.p(u.cx, u.cy, up) })).sort((a, b) => a.p[1] - b.p[1]), k0 = s.watch ? 0.8 : 1, top = s.clear[0] + FH + 8;
    for (const { u, p: [ux, uy] } of list) {
      // enemies outside the picture keep a flag at its edge, so you can still send somebody at them
      const pin = !s.watch && u.side === 1 && u.state === 'ok' && (uy < top || ((ux < 14 || ux > this.w - 14) && u.near < 60)), x = pin ? clamp(ux, 18, this.w - 18) : ux, y = pin ? clamp(uy, top, this.h - s.clear[1]) : uy;
      if (x < -20 || x > this.w + 20 || y < -20 || y > this.h + 40) continue;
      c.save(); if (k0 !== 1) { c.translate(x, y); c.scale(k0, k0); c.translate(-x, -y); }
      if (pin) { const t = Math.atan2(uy - y, ux - x), a = x, b = y - FH / 2 - 6, r = 21; c.beginPath(); c.moveTo(a + Math.cos(t) * (r + 7), b + Math.sin(t) * (r + 7)); c.lineTo(a + Math.cos(t + 0.55) * r, b + Math.sin(t + 0.55) * r); c.lineTo(a + Math.cos(t - 0.55) * r, b + Math.sin(t - 0.55) * r); c.closePath(); c.fillStyle = f.them; c.strokeStyle = f.ink; c.lineWidth = 2; c.stroke(); c.fill(); }
      const colour = u.side ? f.them : f.you, on = s.picked.has(u), l = Math.round(x - FW / 2), t = Math.round(y - FH - 6), k = clamp(u.men.length / u.total, 0, 1), gone = u.state === 'rout', shaky = !gone && u.morale < STATS[u.kind].morale * u.grade * 0.3 && Math.sin(s.time * 12) > 0;
      if (!gone) this.at.set(u, [x, t + FH / 2 + 3]);
      c.globalAlpha = gone ? 0.65 : 1; c.fillStyle = f.ink; if (!pin) c.fillRect(Math.round(x) - 1, t + FH, 2, 8);
      if (on) { c.fillStyle = f.ink; c.fillRect(l - 5, t - 5, FW + 10, FH + 10); c.fillStyle = f.pick; c.fillRect(l - 3.5, t - 3.5, FW + 7, FH + 7); }
      const cloth = gone || shaky ? '#ffffff' : print && !on ? f.paper : colour, mark = gone || shaky ? '#8a8494' : print && !on ? colour : f.paper;
      if (pixel) { if (!on) { c.fillStyle = f.ink; c.fillRect(l - 2, t - 2, FW + 4, FH + 4); } c.fillStyle = cloth; c.fillRect(l, t, FW, FH); drawBits(c, u.kind, l + 3, t + 2, 2, mark); }
      else {
        c.beginPath(); c.roundRect(l, t, FW, FH, print ? 1 : 3); c.fillStyle = cloth; c.fill(); c.lineWidth = 1.5; c.strokeStyle = f.ink; c.stroke();
        if (print && !gone) { c.fillStyle = colour; c.fillRect(l + 0.8, t + 0.8, FW - 1.6, 3.4); }
        drawIcon(c, u.kind, l + 4.5, t + 5.5, 15, mark);
      }
      if (u.boards && !gone) { const a = l + FW - 5, b = t + 8; for (const [o, col] of [[1.5, f.ink], [0, '#d2a468']] as const) { c.fillStyle = col; c.fillRect(a - o, b - o, 10 + o * 2, 13 + o * 2); } c.fillStyle = f.ink; c.fillRect(a + 3, b, 0.9, 13); c.fillRect(a + 6.2, b, 0.9, 13); c.fillStyle = colour; c.fillRect(a, b + 3, 10, 3); } // they carry shields
      if (u.hidden) { const a = l + FW + 2, b = t + 1; c.beginPath(); c.arc(a, b, 8, 0, 7); c.fillStyle = f.ink; c.fill(); c.strokeStyle = f.paper; c.lineWidth = 1.6; c.beginPath(); c.arc(a, b - 3.4, 5, 0.45, 2.7); for (const q of [0.75, 1.57, 2.4]) { c.moveTo(a + Math.cos(q) * 5, b - 3.4 + Math.sin(q) * 5); c.lineTo(a + Math.cos(q) * 7.6, b - 3.4 + Math.sin(q) * 7.6); } c.stroke(); } // an eye that's shut: nobody has seen them
      c.fillStyle = f.ink; c.fillRect(l, t + FH - 5, FW, 5); c.fillStyle = k > 0.5 ? '#9fd86a' : k > 0.25 ? '#f2b632' : '#ff7a5c'; c.fillRect(l + 1, t + FH - 4, Math.round((FW - 2) * k), 3);
      c.restore();
    }
  }
}
