// The battle: every man on the field, no drawing. Stepped by `step(dt)`.
import { type Kind, STATS, type Stat, shoots } from './units.ts';
import { FIELD, SOLID, height, inStream, inWoods } from './land.ts';
import { type Spot, inField, slot } from './orders.ts';
import { clamp, dist, rng, turn } from './util.ts';

export type Side = 0 | 1; // 0 is you, in the south
export type Man = {
  id: number; u: Unit; x: number; y: number;
  /** Where he was a step ago, so drawing can glide between steps. */
  px: number; py: number;
  vx: number; vy: number; f: number; hp: number; slot: number; foe: Man | null;
  think: number; cd: number; load: number; ammo: number;
  /** 0..1, how hard he's running: spent on the first blow. */
  run: number;
  /** For drawing: seconds since his last blow or shot, steps taken, seconds since he was hit. */
  blow: number; walk: number; hurt: number; dead: boolean;
};
export type Unit = {
  id: number; kind: Kind; side: Side; men: Man[]; total: number;
  /** Where the formation is and faces. Men walk to their slots in it. */
  x: number; y: number; f: number; cols: number;
  tx: number; ty: number; order: 'hold' | 'move' | 'attack'; foe: Unit | null;
  /** Middle of the men, and how far they reach from it. */
  cx: number; cy: number; r: number;
  morale: number; state: 'ok' | 'rout' | 'gone'; since: number; rallied: boolean;
  /** Share of men fighting right now, how far they trail their slots, how lately they lost someone. */
  contact: number; lag: number; calm: number;
  on: number; rest: number;
  /** Enemies killed. */
  kills: number; wave: 1 | 2;
};
export type Shot = { x0: number; y0: number; h0: number; x1: number; y1: number; h1: number; t: number; T: number; side: Side; u: Unit; fire: boolean };
export type Fallen = { x: number; y: number; f: number; kind: Kind; side: Side; id: number; t: number };
export type Event = { t: 'gun' | 'bow' | 'clash' | 'die' | 'rout' | 'charge' | 'skill' | 'splash' | 'land' | 'rally'; x: number; y: number; f: number; side: Side; kind?: Kind };
export type Muster = { kind: Kind; x: number; y: number; wave?: 1 | 2 };

const CELL = 3, GW = 64, GH = 88, GX = -96, GY = -132;
const cell = (x: number, y: number) => clamp(Math.floor((y - GY) / CELL), 0, GH - 1) * GW + clamp(Math.floor((x - GX) / CELL), 0, GW - 1);

export class Sim {
  units: Unit[] = []; shots: Shot[] = []; fallen: Fallen[] = []; events: Event[] = [];
  time = 0;
  /** null while it goes on. */
  winner: Side | null = null;
  /** Before BEGIN: you may move your men about, nobody fights. */
  deploy = true;
  rand: () => number;
  private grid: Man[][] = Array.from({ length: GW * GH }, () => []);
  private solid: { x: number; y: number; r: number }[][] = Array.from({ length: GW * GH }, () => []);
  private ids = 0;

  constructor(yours: Muster[], theirs: Muster[], seed = 1) {
    this.rand = rng(seed * 7919 + 13);
    for (const p of SOLID) this.solid[cell(p.x, p.y)].push({ x: p.x, y: p.y, r: p.kind === 'rock' ? 0.9 * p.s : 0.5 });
    ([yours, theirs] as const).forEach((list, side) => list.forEach((m) => this.muster(m, side as Side)));
  }
  private muster(m: Muster, side: Side): void {
    const s = STATS[m.kind], f = side ? -Math.PI / 2 : Math.PI / 2;
    const u: Unit = { id: this.units.length, kind: m.kind, side, men: [], total: s.men, x: m.x, y: m.y, f, cols: s.cols, tx: m.x, ty: m.y, order: 'hold', foe: null, cx: m.x, cy: m.y, r: 8, morale: s.morale, state: 'ok', since: 0, rallied: false, contact: 0, lag: 0, calm: 9, on: 0, rest: 0, kills: 0, wave: m.wave ?? 1 };
    for (let k = 0; k < s.men; k++) {
      const p = slot(u, s.gap, s.men, k);
      u.men.push({ id: this.ids++, u, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, f, hp: s.hp, slot: k, foe: null, think: this.rand() * 0.3, cd: this.rand() * s.every, load: this.rand() * 1.5, ammo: s.ammo ?? 0, run: 0, blow: 9, walk: this.rand() * 6, hurt: 9, dead: false });
    }
    this.units.push(u);
  }

  /** Units still under orders. */
  standing(side: Side): Unit[] { return this.units.filter((u) => u.side === side && u.state === 'ok'); }
  count(side: Side): number { return this.units.reduce((n, u) => n + (u.side === side && u.state !== 'gone' ? u.men.length : 0), 0); }

  // ---- orders
  go(s: Spot): void {
    const u = s.u;
    if (u.state !== 'ok') return;
    const p = inField(s);
    if (this.deploy) p.y = Math.min(p.y, -22);
    Object.assign(u, { order: 'move', foe: null, tx: p.x, ty: p.y, x: u.cx, y: u.cy, f: s.f, cols: Math.max(1, Math.round(s.cols)) });
    this.dress(u);
  }
  attack(u: Unit, foe: Unit): void {
    if (u.state !== 'ok' || foe.state === 'gone' || this.deploy) return;
    if (u.order === 'attack' && u.foe === foe) return;
    Object.assign(u, { order: 'attack', foe, x: u.cx, y: u.cy });
    const f = Math.atan2(foe.cy - u.cy, foe.cx - u.cx);
    if (Math.abs(turn(u.f, f)) > 0.9) { u.f = f; this.dress(u); }
    if (u.kind === 'yari' && u.on) u.on = 0; // you can't chase behind a spear wall
  }
  hold(u: Unit): void { Object.assign(u, { order: 'hold', foe: null, x: u.cx, y: u.cy, tx: u.cx, ty: u.cy }); }
  /** The one thing each kind of unit can do. Returns false if it isn't ready. */
  skill(u: Unit): boolean {
    const s = STATS[u.kind].skill;
    if (u.state !== 'ok' || this.deploy) return false;
    if (s.secs === 0) { u.on = u.on ? 0 : 1; if (u.on && u.order === 'attack') this.hold(u); this.say('skill', u.cx, u.cy, u); return true; }
    if (u.rest > 0 || u.on > 0) return false;
    u.on = s.secs; u.rest = s.rest;
    this.say('skill', u.cx, u.cy, u);
    if (u.kind === 'general') for (const v of this.units) if (v.side === u.side && v.state !== 'gone' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 45) {
      v.morale = Math.min(STATS[v.kind].morale, Math.max(v.morale, 0) + 28);
      if (v.state === 'rout') this.rally(v);
    }
    if (u.kind === 'oni') for (const v of this.units) if (v.side !== u.side && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 26) v.morale -= 10;
    return true;
  }
  private rally(u: Unit): void { u.state = 'ok'; u.since = 0; u.rallied = true; u.morale = Math.max(u.morale, 30); this.hold(u); u.f = u.side ? -Math.PI / 2 : Math.PI / 2; this.dress(u); this.say('rally', u.cx, u.cy, u); }
  private say(t: Event['t'], x: number, y: number, u: Unit, f = 0): void { this.events.push({ t, x, y, f, side: u.side, kind: u.kind }); }

  /** Gives every man the slot nearest to where he already stands, so they don't run through each other. */
  private dress(u: Unit): void {
    const c = Math.cos(u.f), s = Math.sin(u.f), ahead = (m: Man) => m.x * c + m.y * s, side = (m: Man) => m.x * s - m.y * c;
    u.men.sort((a, b) => ahead(b) - ahead(a));
    for (let i = 0; i < u.men.length; i += u.cols) {
      const row = u.men.slice(i, i + u.cols).sort((a, b) => side(a) - side(b));
      row.forEach((m, k) => (u.men[i + k] = m));
    }
    u.men.forEach((m, k) => (m.slot = k));
  }

  // ---- one step
  step(dt: number): void {
    if (this.winner === null || this.units.some((u) => u.state === 'rout')) this.time += dt;
    for (const g of this.grid) g.length = 0;
    for (const u of this.units) if (u.state !== 'gone') for (const m of u.men) this.grid[cell(m.x, m.y)].push(m);
    for (const u of this.units) if (u.state !== 'gone') this.unit(u, dt);
    for (const u of this.units) if (u.state !== 'gone') for (const m of [...u.men]) if (!m.dead) this.man(m, u, STATS[u.kind], dt);
    this.fly(dt);
    if (this.winner === null && !this.deploy) for (const side of [0, 1] as Side[]) if (!this.standing(side).length) this.winner = side ? 0 : 1;
  }

  private unit(u: Unit, dt: number): void {
    const s = STATS[u.kind], n = u.men.length;
    if (!n) { u.state = 'gone'; return; }
    let x = 0, y = 0;
    for (const m of u.men) { x += m.x; y += m.y; }
    u.cx = x / n; u.cy = y / n;
    let r = 0, lag = 0, near = 0;
    for (const m of u.men) {
      r = Math.max(r, Math.hypot(m.x - u.cx, m.y - u.cy));
      const p = slot(u, s.gap, n, m.slot); lag += Math.hypot(m.x - p.x, m.y - p.y);
      if (m.foe && !m.foe.dead && dist(m, m.foe) < s.reach + 2.2) near++;
    }
    u.r = r; u.lag = lag / n; u.contact = near / n; u.calm += dt; u.since += dt;
    if (u.on > 0 && s.skill.secs) u.on = Math.max(0, u.on - dt);
    if (u.rest > 0) u.rest = Math.max(0, u.rest - dt);
    if (this.deploy) { this.march(u, s, dt * 1.6); return; }

    if (u.state === 'rout') {
      if (u.side ? u.cy > FIELD.north + 22 : u.cy < FIELD.south - 18) { u.state = 'gone'; return; }
      if (u.since > 7 && !u.rallied && n > u.total * 0.4 && !this.units.some((v) => v.side !== u.side && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 32)) this.rally(u);
      return;
    }
    // ---- nerve
    const steady = this.units.some((v) => v.side === u.side && v.kind === 'general' && v !== u && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 34);
    const top = s.morale * (0.45 + 0.55 * (n / u.total));
    if (u.contact < 0.08 && u.calm > 3) u.morale = Math.min(top, u.morale + (steady ? 3 : 1.6) * dt);
    if (u.contact > 0.15) {
      const crowd = this.units.reduce((k, v) => k + (v.side !== u.side && v.state === 'ok' && v.foe === u && v.contact > 0.1 ? 1 : 0), 0);
      u.morale -= Math.max(0, crowd - 1) * (steady ? 0.7 : 1.1) * dt;
    }
    if (u.kind === 'katana' && u.on) u.morale = Math.max(u.morale, 12);
    if (u.morale <= 0 || n <= u.total * 0.12) { this.rout(u); return; }
    this.march(u, s, dt);
  }
  private rout(u: Unit): void {
    u.state = 'rout'; u.since = 0; u.order = 'hold'; u.foe = null; u.on = 0;
    for (const m of u.men) m.foe = null;
    this.say('rout', u.cx, u.cy, u);
    for (const v of this.units) if (v !== u && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 40) v.morale += v.side === u.side ? (u.kind === 'general' ? -22 : -7) : 6;
  }

  /** Slides the formation toward where it's going. */
  private march(u: Unit, s: Stat, dt: number): void {
    let gx = u.tx, gy = u.ty, stop = 0;
    if (u.order === 'attack' && u.foe) {
      if (u.foe.state !== 'ok') { this.hold(u); return; }
      gx = u.foe.cx; gy = u.foe.cy;
      const want = Math.atan2(gy - u.y, gx - u.x), d = turn(u.f, want);
      u.f += clamp(d, -1.6 * dt, 1.6 * dt);
      if (Math.abs(d) > 1.7) { u.f = want; this.dress(u); }
      if (s.range && u.men.some((m) => m.ammo > 0)) stop = s.range * 0.86;
    }
    const d = Math.hypot(gx - u.x, gy - u.y);
    if (d <= stop + 0.05) { if (u.order === 'move') u.order = 'hold'; return; }
    let v = this.pace(u, s) * (u.order === 'attack' && u.contact > 0.12 ? 0.22 : 1);
    if (u.lag > 3.5) v *= clamp(1.7 - u.lag / 5, 0.15, 1);
    const k = Math.min(d - stop, v * dt) / d;
    u.x += (gx - u.x) * k; u.y += (gy - u.y) * k;
  }
  private pace(u: Unit, s: Stat): number {
    let v = s.speed;
    if (u.kind === 'yari' && u.on) v *= 0.5;
    if ((u.kind === 'katana' || u.kind === 'cav') && u.on) v *= 1.3;
    return v;
  }

  private man(m: Man, u: Unit, s: Stat, dt: number): void {
    m.px = m.x; m.py = m.y; m.blow += dt; m.hurt += dt; m.cd -= dt; m.think -= dt;
    const rout = u.state === 'rout', wall = u.kind === 'yari' && u.on > 0;
    if (m.foe && (m.foe.dead || m.foe.u.state === 'gone')) m.foe = null;
    if (!this.deploy && !rout && m.think <= 0) {
      m.think = 0.25 + this.rand() * 0.15;
      m.foe = this.nearest(m, wall || u.order === 'move' ? s.reach + 1.2 : u.order === 'attack' ? 7.5 : 5.5);
    }
    let gx: number, gy: number, max = this.pace(u, s) * 1.25, still = false;
    if (rout) { gx = m.x + (m.x - u.cx) * 0.1; gy = u.side ? 200 : -200; max = s.speed * 1.12; m.foe = null; }
    else {
      const p = slot(u, s.gap, u.men.length, m.slot);
      gx = p.x; gy = p.y;
      if (m.foe) {
        const d = dist(m, m.foe) - STATS[m.foe.u.kind].r - s.r;
        if (d <= s.reach) {
          if (m.cd <= 0) { this.strike(m, m.foe); m.cd = s.every * (0.8 + this.rand() * 0.4); }
          still = u.order !== 'move' && d < s.reach * 0.8;
        } else if (u.order !== 'move' && !wall && Math.hypot(m.foe.x - p.x, m.foe.y - p.y) < (u.order === 'attack' ? 16 : 7)) { gx = m.foe.x; gy = m.foe.y; }
      } else if (s.range) this.shoot(m, u, s, dt);
    }
    // ---- feet
    let dx = gx - m.x, dy = gy - m.y;
    const d = Math.hypot(dx, dy);
    if (still || d < 0.12) { dx = dy = 0; } else { const v = Math.min(max, d * 3.2) / d; dx *= v; dy *= v; }
    if (inStream(m.x, m.y)) { dx *= 0.5; dy *= 0.5; if (d > 1 && this.rand() < dt * 1.5) this.say('splash', m.x, m.y, u); }
    else if (inWoods(m.x, m.y)) { const k = s.horse ? 0.5 : 0.8; dx *= k; dy *= k; }
    const grip = Math.min(1, (s.horse ? 3.5 : 8) * dt);
    m.vx += (dx - m.vx) * grip; m.vy += (dy - m.vy) * grip;
    m.x += m.vx * dt; m.y += m.vy * dt;
    const going = Math.hypot(m.vx, m.vy);
    m.run = clamp(m.run + (going > s.speed * 0.75 && !still ? 0.9 : -1.6) * dt, 0, 1);
    m.walk += going * dt * (s.horse ? 1.5 : 2.6);
    // ---- elbows
    const cx = clamp(Math.floor((m.x - GX) / CELL), 0, GW - 1), cy = clamp(Math.floor((m.y - GY) / CELL), 0, GH - 1);
    for (let j = Math.max(0, cy - 1); j <= Math.min(GH - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(GW - 1, cx + 1); i++) {
      for (const o of this.grid[j * GW + i]) {
        if (o === m || o.dead) continue;
        const b = STATS[o.u.kind], ex = m.x - o.x, ey = m.y - o.y, near = s.r + b.r, q = ex * ex + ey * ey;
        if (q >= near * near || q < 1e-6) continue;
        const e = Math.sqrt(q), w = b.r / (s.r + b.r), k = ((near - e) / e) * 0.5 * w * (rout && o.u.side === u.side ? 0.4 : 1);
        m.x += ex * k; m.y += ey * k;
      }
      for (const t of this.solid[j * GW + i]) { const ex = m.x - t.x, ey = m.y - t.y, e = Math.hypot(ex, ey), near = t.r + s.r; if (e < near && e > 0.01) { m.x += (ex / e) * (near - e); m.y += (ey / e) * (near - e); } }
    }
    const look = m.foe && !rout ? Math.atan2(m.foe.y - m.y, m.foe.x - m.x) : going > 1.1 ? Math.atan2(m.vy, m.vx) : u.f;
    m.f += clamp(turn(m.f, look), -9 * dt, 9 * dt);
  }

  private nearest(m: Man, far: number): Man | null {
    const k = Math.ceil(far / CELL), cx = Math.floor((m.x - GX) / CELL), cy = Math.floor((m.y - GY) / CELL);
    let best: Man | null = null, bd = far * far;
    for (let j = Math.max(0, cy - k); j <= Math.min(GH - 1, cy + k); j++) for (let i = Math.max(0, cx - k); i <= Math.min(GW - 1, cx + k); i++) for (const o of this.grid[j * GW + i]) {
      if (o.u.side === m.u.side || o.dead) continue;
      const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2 + (o.u.state === 'rout' ? 12 : 0);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  private strike(a: Man, b: Man): void {
    const A = STATS[a.u.kind], B = STATS[b.u.kind], au = a.u, bu = b.u;
    a.blow = 0;
    const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1, front = (dx * Math.cos(bu.f) + dy * Math.sin(bu.f)) / d;
    let atk = A.atk, def = B.def, dmg = A.dmg, p = 0.3;
    if (au.kind === 'katana' && au.on) { atk += 22; dmg *= 1.2; }
    if (bu.state === 'rout') { def = 0; dmg *= 1.5; }
    else if (front < -0.35) def *= 0.25;
    else if (front < 0.35) def *= 0.6;
    const wall = bu.kind === 'yari' && bu.on > 0 && front >= 0.35;
    if (wall) def += 24;
    if (au.kind === 'yari' && B.horse) dmg *= 2;
    if (inStream(a.x, a.y)) atk -= 16;
    if (A.horse && inWoods(a.x, a.y)) atk -= 24;
    p += (atk - def) / 130 + clamp((height(a.x, a.y) - height(b.x, b.y)) * 0.035, -0.14, 0.14);
    if (a.run > 0.45 && A.charge > 0.2) {
      if (bu.kind === 'yari' && A.horse && front >= 0.35 && bu.state === 'ok') { this.hurt(a, wall ? 150 : 65, bu, 'blade', front); } // ran onto the spears
      if (!wall) {
        dmg *= 1 + A.charge * a.run * (au.kind === 'cav' && au.on ? 1.35 : 1); p += 0.3 * a.run;
        const k = A.horse ? 5.5 : 2;
        b.vx -= (dx / d) * k; b.vy -= (dy / d) * k;
        if (A.horse) { bu.morale -= 0.8; this.say('charge', b.x, b.y, au); }
      }
      a.run = 0;
    }
    if (this.rand() < 0.5) this.say('clash', (a.x + b.x) / 2, (a.y + b.y) / 2, au);
    if (au.kind === 'oni') { // a club takes everyone it meets
      for (const o of this.around(b.x, b.y, 2.1)) if (o.u.side !== au.side) { o.vx -= (dx / d) * 7; o.vy -= (dy / d) * 7; if (this.rand() < 0.6) this.hurt(o, dmg * 0.7, au, 'blade', front); }
      return;
    }
    if (this.rand() < clamp(p, 0.05, 0.92)) this.hurt(b, dmg * (0.75 + this.rand() * 0.5), au, 'blade', front);
  }
  private around(x: number, y: number, r: number): Man[] {
    const got: Man[] = [], cx = Math.floor((x - GX) / CELL), cy = Math.floor((y - GY) / CELL), k = Math.ceil(r / CELL);
    for (let j = Math.max(0, cy - k); j <= Math.min(GH - 1, cy + k); j++) for (let i = Math.max(0, cx - k); i <= Math.min(GW - 1, cx + k); i++) for (const o of this.grid[j * GW + i]) if (!o.dead && (o.x - x) ** 2 + (o.y - y) ** 2 < r * r) got.push(o);
    return got;
  }

  private hurt(b: Man, dmg: number, by: Unit, how: 'blade' | 'arrow' | 'fire' | 'gun', front = 1): void {
    if (b.dead) return;
    b.hp -= dmg; b.hurt = 0;
    const u = b.u;
    if (how === 'gun') u.morale -= 0.25; else if (how === 'fire') u.morale -= 0.45;
    if (front < -0.35 && u.state === 'ok') u.morale -= 0.35;
    if (b.hp > 0) return;
    b.dead = true; by.kills++;
    this.fallen.push({ x: b.x, y: b.y, f: b.f, kind: u.kind, side: u.side, id: b.id, t: this.time });
    this.say('die', b.x, b.y, u, b.f);
    // the man behind steps up, all the way back
    const men = u.men;
    let k = b.slot;
    for (; k + u.cols < men.length; k += u.cols) { men[k] = men[k + u.cols]; men[k].slot = k; }
    const last = men.pop()!;
    if (last !== b && k < men.length) { men[k] = last; last.slot = k; }
    u.calm = 0;
    const guarded = this.units.some((v) => v.side === u.side && v.kind === 'general' && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 34);
    u.morale -= (100 / u.total) * 1.25 * (how === 'gun' ? 1.3 : how === 'fire' ? 1.2 : 1) * (front < -0.35 ? 1.6 : front < 0.35 ? 1.25 : 1) * (guarded ? 0.72 : 1);
    if (by.state === 'ok') by.morale = Math.min(STATS[by.kind].morale, by.morale + 0.35);
  }

  // ---- bows and guns
  private shoot(m: Man, u: Unit, s: Stat, dt: number): void {
    m.load -= dt * (u.on && u.kind === 'teppo' ? 2.4 : 1);
    if (m.load > 0 || m.ammo <= 0 || this.deploy || u.order === 'move' || Math.hypot(m.vx, m.vy) > 1.2) return;
    const t = u.foe && u.foe.state === 'ok' && u.foe.r - Math.hypot(u.foe.cx - m.x, u.foe.cy - m.y) > -s.range! ? u.foe : this.mark(u, s.range!);
    if (!t) return;
    const v = t.men[Math.floor(this.rand() * t.men.length)], d = dist(m, v);
    if (d > s.range! * 1.12) return;
    const h0 = height(m.x, m.y), h1 = height(v.x, v.y);
    if (u.kind === 'teppo') {
      // bullets fly straight: friends in front block them, unless you stand well above
      if (h0 - h1 < 3.2) for (const k of [3, 6, 10, 15]) if (k < d - 3) for (const o of this.around(m.x + ((v.x - m.x) / d) * k, m.y + ((v.y - m.y) / d) * k, 0.9)) if (o.u !== u && o.u.side === u.side) { m.load = 0.4; return; }
      m.load = s.reload! * (0.9 + this.rand() * 0.2);
      this.say('gun', m.x, m.y, u, Math.atan2(v.y - m.y, v.x - m.x));
      if (this.rand() < 0.78 - 0.5 * (d / s.range!) - (inWoods(v.x, v.y) ? 0.2 : 0)) this.hurt(v, s.shot! * (0.8 + this.rand() * 0.5), u, 'gun');
    } else {
      m.load = s.reload! * (0.85 + this.rand() * 0.3);
      const T = 0.5 + d / 42, off = 0.9 + d * 0.034, lead = t.order === 'hold' ? 0 : T * 0.8;
      this.say('bow', m.x, m.y, u);
      this.shots.push({ x0: m.x, y0: m.y, h0: h0 + 2, x1: v.x + v.vx * lead + (this.rand() - 0.5) * 2 * off, y1: v.y + v.vy * lead + (this.rand() - 0.5) * 2 * off, h1, t: 0, T, side: u.side, u, fire: u.on > 0 });
    }
    m.ammo--; m.blow = 0;
  }
  /** Who a unit shoots at by itself: the nearest in range, and not into your own men if it can help it. */
  private mark(u: Unit, far: number): Unit | null {
    let best: Unit | null = null, bd = 1e9;
    for (const v of this.units) {
      if (v.side === u.side || v.state !== 'ok') continue;
      const d = Math.hypot(v.cx - u.cx, v.cy - u.cy);
      if (d - v.r < far && d + (v.contact > 0.12 ? 60 : 0) < bd) { bd = d + (v.contact > 0.12 ? 60 : 0); best = v; }
    }
    return best;
  }
  private fly(dt: number): void {
    let n = 0;
    for (const a of this.shots) {
      a.t += dt;
      if (a.t < a.T) { this.shots[n++] = a; continue; }
      this.say('land', a.x1, a.y1, a.u);
      if (inWoods(a.x1, a.y1) && this.rand() < 0.5) continue;
      const hit = this.around(a.x1, a.y1, 1.15)[0]; // arrows don't care whose side you're on
      if (hit && this.rand() < 0.75) this.hurt(hit, STATS.bow.shot! * (a.fire ? 1.35 : 1) * (0.7 + this.rand() * 0.6) * (hit.u.kind === 'oni' ? 0.6 : 1), a.u, a.fire ? 'fire' : 'arrow');
    }
    this.shots.length = n;
  }
}
export const missiles = (u: Unit) => shoots(u.kind);
