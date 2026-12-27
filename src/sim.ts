// The battle: every man on the field, no drawing. Stepped by `step(dt)`.
import { type Kind, STATS, type Stat, files } from './units.ts';
import { FIELD, type Gap, type Sky, barY, barred, height, inStream, inWet, inWoods, land, solid, thick } from './land.ts';
import { type Spot, inField, slot } from './orders.ts';
import { type Pt, clamp, dist, hash, rng, turn } from './util.ts';

export type Side = 0 | 1; // 0 is you, in the south
export type Man = {
  id: number; u: Unit; x: number; y: number;
  /** Where he was a step ago, so drawing can glide between steps. */
  px: number; py: number;
  vx: number; vy: number; f: number; hp: number; slot: number; foe: Man | null;
  /** His place in the ranks, on the ground. */
  sx: number; sy: number;
  think: number; cd: number; load: number; ammo: number;
  /** 0..1, how hard he's running: spent on the first blow. */
  run: number;
  /** For drawing: seconds since his last blow or shot, steps taken, seconds since he was hit. */
  blow: number; walk: number; hurt: number; dead: boolean;
  /** In camp: sitting by the fire. */
  sit?: boolean;
  /** Not one of yours yet, so in his own colours. */
  guest?: boolean;
};
export type Unit = {
  id: number; kind: Kind; side: Side; men: Man[]; total: number;
  /** Where the formation is and faces. Men walk to their slots in it. */
  x: number; y: number; f: number; cols: number;
  tx: number; ty: number; order: 'hold' | 'move' | 'attack'; foe: Unit | null;
  /** The rest of the way there, when you drew one, and who to attack at the end of it. */
  path: Pt[]; then: Unit | null;
  /** On a drawn way they face where they walk, and turn to the enemy at the end. */
  turned: boolean;
  /** Middle of the men, and how far they reach from it. */
  cx: number; cy: number; r: number;
  morale: number; state: 'ok' | 'rout' | 'gone'; since: number; rallied: boolean;
  /** Share of men fighting right now, how far they trail their slots, how lately they lost someone. */
  contact: number; lag: number; calm: number;
  on: number; rest: number;
  /** Enemies killed, and how many of those with arrows or shot. */
  kills: number; shot: number;
  /** Wooden shields in front of them: how much is left, 0 to 1. They stop arrows from the front, and burn. */
  boards: number;
  /** Men lost to arrows and shot in the last ten seconds or so. */
  pelt: number;
  /** In fog: near enough for you to make them out. */
  seen: boolean; wave: 1 | 2; grade: number;
  /** Keeps its place until you come close or hurt it badly. */
  post: boolean;
  /** Came on during the battle: goes straight for you. */
  rush: boolean;
  /** Metres to the nearest enemy still fighting. */
  near: number;
  /** Times their usual speed. */
  pace: number;
  /** How fast they shoot, times the usual. */
  haste: number;
  /** Waiting beside a road: nobody shoots until they're told whom to shoot. And nobody has seen them yet. */
  quiet: boolean; hidden: boolean;
  /** On the way off the map: gone, but not lost, once they reach the edge of it. */
  home: boolean;
  /** How much worse everything hurts them: 1, or more when they're caught on the march. */
  bare: number;
  /** Which unit this was before the battle, for whoever keeps count. */
  tag: number;
  /** Told to go for somebody else in the middle of a fight: for this many seconds they push past whoever is in the way. */
  free: number;
};
/** What a unit had been told, so an order can be taken back. */
export type Told = Pick<Unit, 'order' | 'foe' | 'path' | 'then' | 'turned' | 'tx' | 'ty' | 'f' | 'cols' | 'on'>;
export type Shot = { x0: number; y0: number; h0: number; x1: number; y1: number; h1: number; t: number; T: number; side: Side; u: Unit; fire: boolean };
export type Fallen = { x: number; y: number; f: number; kind: Kind; side: Side; id: number; t: number };
export type Event = { t: 'gun' | 'bow' | 'clash' | 'die' | 'rout' | 'charge' | 'skill' | 'splash' | 'land' | 'rally' | 'arrive' | 'gate' | 'sally' | 'back' | 'burnt' | 'alarm' | 'away'; x: number; y: number; f: number; side: Side; kind?: Kind };
export type Muster = { kind: Kind; x: number; y: number; men?: number; wave?: 1 | 2;
  /** Men side by side, if not the usual. */
  cols?: number;
  /** How good they are: 1 is trained men, less is a levy. */
  grade?: number;
  /** Arrows and shot, times the usual. */
  quiver?: number;
  /** They carry wooden shields. */
  boards?: boolean;
  /** Which way they face, if not at the other side. */
  f?: number;
  post?: boolean; pace?: number; haste?: number; tag?: number;
  /** Seconds into the battle that they turn up. */
  at?: number };
/** What wins it besides beating everybody: lasting so long, or having a place to yourself for so long. */
export type Goal = { kind: 'rout' } | { kind: 'hold'; secs: number } | { kind: 'take'; x: number; y: number; r: number; secs: number }
  /** Last `secs`, and don't let them have the place to themselves for `lose`. Or get their general. */
  | { kind: 'keep'; x: number; y: number; r: number; secs: number; lose: number } | { kind: 'head' }
  /** Do what harm you can in so long, and get away. `all`: how many of them will be at the battle if you do none. */
  | { kind: 'raid'; secs: number; all: number };

/** Seconds in one step of the battle. */
export const STEP = 1 / 30;
/** How often an even blow lands. */
const BLOW = 0.2;
/** Bigger makes every fight last longer: time between blows, and between shots. */
const PACE = 2.3, LOADING = 1.45;
/** Men who ran and came to their senses walk back at least this close, where you can see them. */
const BACK = { x: 42, y: 68 };
const CELL = 3, GW = 64, GH = 88, GX = -96, GY = -132;
const cell = (x: number, y: number) => clamp(Math.floor((y - GY) / CELL), 0, GH - 1) * GW + clamp(Math.floor((x - GX) / CELL), 0, GW - 1);

export class Sim {
  units: Unit[] = []; shots: Shot[] = []; fallen: Fallen[] = []; events: Event[] = [];
  time = 0;
  /** When it was decided. */
  ended = 0;
  /** null while it goes on. */
  winner: Side | null = null;
  /** Before BEGIN: you may move your men about, nobody fights. */
  deploy = true;
  goal: Goal;
  /** Seconds you've had the place to yourself. When it's yours to keep: seconds they have. */
  taken = 0;
  /** Bridges, breaches, and gates with what's left of them. */
  gaps: Gap[];
  readonly sky: Sky = land.sky ?? 'clear';
  /** Enemies still on their way. */
  later: Muster[] = [];
  private bar = barred();
  rand: () => number;
  private grid: Man[][] = Array.from({ length: GW * GH }, () => []);
  private solid: { x: number; y: number; r: number }[][] = Array.from({ length: GW * GH }, () => []);
  private ids = 0;

  /** Fought on whatever land was last laid down. */
  constructor(yours: Muster[], theirs: Muster[], seed = 1, goal: Goal = { kind: 'rout' }) {
    this.rand = rng(seed * 7919 + 13); this.goal = goal; this.gaps = land.gaps.map((g) => ({ ...g }));
    // a big thing is in every cell it touches, because a man only looks round his own
    for (const p of solid()) { const k = Math.ceil(p.r / CELL), had = new Set<number>(); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const c = cell(p.x + i * CELL, p.y + j * CELL); if (!had.has(c)) { had.add(c); this.solid[c].push(p); } } }
    ([yours, theirs] as const).forEach((list, side) => list.forEach((m) => { if (m.at) this.later.push(m); else this.muster(m, side as Side); }));
  }
  private muster(m: Muster, side: Side): Unit {
    const s = STATS[m.kind], n = m.men ?? s.men, f = m.f ?? (side ? -Math.PI / 2 : Math.PI / 2);
    const u: Unit = { id: this.units.length, kind: m.kind, side, men: [], total: n, x: m.x, y: m.y, f, cols: m.cols ?? files(m.kind, n), tx: m.x, ty: m.y, order: 'hold', foe: null, path: [], then: null, turned: false, near: 99, cx: m.x, cy: m.y, r: 8, morale: s.morale * (m.grade ?? 1), state: 'ok', since: 0, rallied: false, contact: 0, lag: 0, calm: 9, on: 0, rest: 0, kills: 0, shot: 0, boards: m.boards ? 1 : 0, pelt: 0, seen: this.sky !== 'fog' || !side, wave: m.wave ?? 1, grade: m.grade ?? 1, free: 0, post: !!m.post, rush: !!m.at, pace: m.pace ?? 1, haste: m.haste ?? 1, quiet: false, hidden: false, home: false, bare: 1, tag: m.tag ?? -1 };
    for (let k = 0; k < n; k++) {
      const p = slot(u, s.gap, n, k);
      u.men.push({ id: this.ids++, u, x: p.x, y: p.y, px: p.x, py: p.y, sx: p.x, sy: p.y, vx: 0, vy: 0, f, hp: s.hp, slot: k, foe: null, think: this.rand() * 0.3, cd: this.rand() * s.every, load: this.rand() * 1.5, ammo: Math.round((s.ammo ?? 0) * (m.quiver ?? 1)), run: 0, blow: 9, walk: this.rand() * 6, hurt: 9, dead: false });
    }
    this.units.push(u); return u;
  }

  /** Units still under orders. */
  standing(side: Side): Unit[] { return this.units.filter((u) => u.side === side && u.state === 'ok'); }
  count(side: Side): number { return this.units.reduce((n, u) => n + (u.side === side && u.state !== 'gone' ? u.men.length : 0), 0); }

  // ---- orders
  go(s: Spot): void {
    const u = s.u;
    if (u.state !== 'ok') return;
    const p = inField(s);
    if (this.deploy) p.y = Math.min(p.y, land.line);
    if (u.kind === 'spear') u.on = 0;
    Object.assign(u, { order: 'move', home: false, foe: null, path: [], then: null, turned: false, tx: p.x, ty: p.y, x: u.cx, y: u.cy, f: s.f, cols: Math.max(1, Math.round(s.cols)) });
    this.dress(u);
  }
  /** March along a way you drew, then face the enemy, or attack whoever is at the end of it. */
  follow(u: Unit, path: Pt[], then: Unit | null): void {
    if (u.state !== 'ok' || !path.length) return;
    const way = path.map(inField);
    if (this.deploy) { for (const p of way) p.y = Math.min(p.y, land.line); then = null; }
    Object.assign(u, { order: 'move', home: false, foe: null, x: u.cx, y: u.cy, tx: way[0].x, ty: way[0].y, path: way.slice(1), then, turned: true });
    if (u.kind === 'spear') u.on = 0;
    this.wheel(u, Math.atan2(way[0].y - u.cy, way[0].x - u.cx));
  }
  /** Off the map: along `way`, or to the nearest edge. Whoever gets there is out of it, with all his men. */
  leave(u: Unit, way?: Pt[]): void {
    if (u.state !== 'ok' || this.deploy) return; const side = u.cx < 0 ? -FIELD.x : FIELD.x;
    this.follow(u, way ?? [FIELD.x - Math.abs(u.cx) < u.cy - FIELD.south ? { x: side, y: u.cy } : { x: u.cx, y: FIELD.south }], null); u.home = true;
  }
  private wheel(u: Unit, f: number): void { if (Math.abs(turn(u.f, f)) > 0.9) { u.f = f; this.dress(u); } }
  attack(u: Unit, foe: Unit): void {
    if (u.state !== 'ok' || foe.state === 'gone' || this.deploy) return;
    if (u.contact > 0.1 && this.apart(u, foe) > 3) u.free = 3;
    if (u.order === 'attack' && u.foe === foe) return;
    Object.assign(u, { order: 'attack', home: false, foe, path: [], then: null, x: u.cx, y: u.cy });
    const f = Math.atan2(foe.cy - u.cy, foe.cx - u.cx);
    if (Math.abs(turn(u.f, f)) > 0.9) { u.f = f; this.dress(u); }
    if (u.kind === 'spear' && u.on) u.on = 0; // you can't chase behind a spear wall
  }
  /** Metres of open ground between two units, about. */
  private apart(a: Unit, b: Unit): number { return Math.hypot(a.cx - b.cx, a.cy - b.cy) - a.r - b.r; }
  hold(u: Unit): void { Object.assign(u, { order: 'hold', home: false, foe: null, path: [], then: null, x: u.cx, y: u.cy, tx: u.cx, ty: u.cy }); }
  told(u: Unit): Told { return { order: u.order, foe: u.foe, path: [...u.path], then: u.then, turned: u.turned, tx: u.tx, ty: u.ty, f: u.f, cols: u.cols, on: u.on }; }
  /** Back to what they were doing before. Men who stood somewhere walk back there. */
  untell(u: Unit, was: Told): void {
    if (u.state !== 'ok') return;
    if (was.order === 'attack' && was.foe?.state === 'ok') { u.cols = was.cols; this.attack(u, was.foe); }
    else Object.assign(u, { order: 'move', home: false, foe: null, path: [...was.path], then: was.then, turned: was.turned, tx: was.tx, ty: was.ty, x: u.cx, y: u.cy, f: was.f, cols: was.cols });
    if (u.kind === 'spear') u.on = was.on;
    this.dress(u);
  }
  /** The one thing each kind of unit can do. Returns false if it isn't ready. */
  skill(u: Unit): boolean {
    const s = STATS[u.kind].skill;
    if (u.state !== 'ok' || this.deploy) return false;
    if (s.secs === 0) { this.hold(u); u.on = 1; this.say('skill', u.cx, u.cy, u); return true; }
    if (u.rest > 0 || u.on > 0) return false;
    u.on = s.secs; u.rest = s.rest;
    this.say('skill', u.cx, u.cy, u);
    if (u.kind === 'general') for (const v of this.units) if (v.side === u.side && v.state !== 'gone' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 45) {
      v.morale = Math.min(STATS[v.kind].morale, Math.max(v.morale, 0) + 28);
      if (v.state === 'rout') this.rally(v);
    }
    if (u.kind === 'giant') for (const v of this.units) if (v.side !== u.side && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 26) v.morale -= 10;
    return true;
  }
  private rally(u: Unit): void { u.state = 'ok'; u.since = 0; u.rallied = true; u.morale = Math.max(u.morale, 30); this.go({ u, x: clamp(u.cx, -BACK.x, BACK.x), y: u.side ? Math.min(u.cy, BACK.y) : Math.max(u.cy, -BACK.y), f: u.side ? -Math.PI / 2 : Math.PI / 2, cols: files(u.kind, u.men.length) }); this.say('rally', u.cx, u.cy, u); }
  /** How far they can shoot today. */
  range(u: Unit): number { const r = STATS[u.kind].range ?? 0; return this.sky === 'fog' ? Math.min(r, 36) : this.sky === 'rain' && u.kind !== 'gun' ? r * 0.8 : r; }
  /** Something the other side's general does that you should hear about. */
  cry(t: 'sally' | 'back' | 'alarm', u: Unit): void { this.say(t, u.cx, u.cy, u); }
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
    this.time += dt;
    for (const g of this.grid) g.length = 0;
    for (const u of this.units) if (u.state !== 'gone') for (const m of u.men) this.grid[cell(m.x, m.y)].push(m);
    for (const u of this.units) if (u.state !== 'gone') this.unit(u, dt);
    for (const u of this.units) if (u.state !== 'gone') for (const m of [...u.men]) if (!m.dead) this.man(m, u, STATS[u.kind], dt);
    this.fly(dt);
    if (this.winner === null && !this.deploy) this.judge(dt);
  }
  private judge(dt: number): void {
    const over = (side: Side) => { this.winner = side; this.ended = this.time; }, raid = this.goal.kind === 'raid';
    if (this.later.length) {
      if (!raid && !this.standing(1).length) for (const m of this.later) m.at = Math.min(m.at!, this.time + 2.5); // nobody left to wait for them
      this.later = this.later.filter((m) => { if (m.at! > this.time) return true; const u = this.muster(m, 1); this.say('arrive', u.x, u.y, u); return false; });
    }
    if (this.goal.kind === 'raid') { // nobody wins it. It's over when your men are away, or the last of them has gone by
      if (this.time > this.goal.secs) for (const u of this.standing(0)) if (!u.home) this.leave(u);
      if (!this.standing(0).length || this.time > this.goal.secs + 14 || !(this.standing(1).some((u) => u.kind !== 'horse') || this.later.some((m) => m.at! < 1e8 && m.kind !== 'horse'))) over(0);
      return;
    }
    if (!this.standing(0).length) return over(1);
    if (!this.standing(1).length && !this.later.length) return over(0);
    const g = this.goal;
    if (g.kind === 'head' && !this.standing(1).some((u) => u.kind === 'general')) return over(0);
    if (g.kind === 'hold' && this.time >= g.secs) return over(0);
    if (g.kind === 'take' || g.kind === 'keep') {
      const there = [0, 0]; for (const u of this.units) if (u.state === 'ok' && Math.hypot(u.cx - g.x, u.cy - g.y) < u.r + g.r) for (const m of u.men) if ((m.x - g.x) ** 2 + (m.y - g.y) ** 2 < g.r * g.r) there[u.side]++;
      const me = g.kind === 'take' ? 0 : 1, need = g.kind === 'take' ? g.secs : g.lose;
      this.taken = clamp(this.taken + (there[me] >= 8 && there[1 - me] * 4 < there[me] ? dt : -dt), 0, need); if (this.taken >= need) over(me as Side); else if (g.kind === 'keep' && this.time >= g.secs) over(0);
    }
  }

  // ---- rivers and walls
  /** The next place to walk to on the way to (gx, gy): over a bridge or through a gate, if the river or the wall is between.
   *  `lane` -1..1 is which part of the gap he uses. Sets `knock` when a shut gate is in the way. */
  private way(x: number, y: number, gx: number, gy: number, lane: number, side: Side): Pt {
    const here = y - barY(x), t = thick(x), at = here < 0 ? -1 : 1, off = gy - barY(gx), deep = Math.abs(here) < t, to = off < 0 ? -1 : 1; this.knock = null;
    if (!deep && at === to) return { x: gx, y: Math.abs(off) < t + 0.4 ? barY(gx) + to * (t + 0.6) : gy };
    let g: Gap | null = null, least = 1e9;
    for (const q of this.gaps) { const c = Math.abs(x - q.x) + Math.abs(gx - q.x) - q.w + (q.hp > 0 && side !== land.holder ? 45 : 0); if (c < least) { least = c; g = q; } }
    if (!g || (!deep && Math.abs(off) < t + 0.4)) return { x: gx, y: barY(gx) + at * (t + 0.6) }; // his place is in the water: wait on the bank
    const half = g.w / 2 - 0.8, mid = barY(g.x), th = thick(g.x), px = g.x + lane * half;
    if (deep || (Math.abs(x - g.x) < half + 0.5 && Math.abs(y - mid) < th + 5)) {
      if (g.hp > 0) { if (side === land.holder) g.ajar = this.time; else { this.knock = g; return { x: clamp(x, g.x - half, g.x + half), y: mid + at * (th + 0.7) }; } }
      return { x: clamp(x, g.x - half, g.x + half), y: mid + to * (th + 2) };
    }
    return { x: px, y: mid + at * (th + 2.4) };
  }
  private knock: Gap | null = null;
  /** Nobody ends up in the river or in the wall, however hard he's pushed. */
  private keep(m: Man): void {
    const t = thick(m.x), d = m.y - barY(m.x); if (Math.abs(d) >= t) return;
    const was = m.py - barY(m.px), h = Math.abs(was) < thick(m.px);
    for (const g of this.gaps) if (g.hp <= 0 || m.u.side === land.holder) { const w = g.w / 2 - 0.3; if (Math.abs(m.x - g.x) <= w) return; if (h && Math.abs(m.px - g.x) <= w + 0.3) { m.x = clamp(m.x, g.x - w, g.x + w); return; } }
    m.y = barY(m.x) + (was < 0 ? -1 : 1) * t;
  }
  /** A wall between two places, and no gap near enough to see through. */
  private walled(x0: number, y0: number, x1: number, y1: number): boolean {
    const w = land.wall; if (w === null || (y0 - w) * (y1 - w) >= 0) return false;
    const x = x0 + ((x1 - x0) * (w - y0)) / (y1 - y0); return !this.gaps.some((g) => g.hp <= 0 && Math.abs(x - g.x) < g.w / 2);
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
      lag += Math.hypot(m.x - m.sx, m.y - m.sy);
      if (m.foe && !m.foe.dead && dist(m, m.foe) < s.reach + 2.2) near++;
    }
    u.near = 99;
    if (!this.deploy || this.sky === 'fog') for (const v of this.units) if (v.side !== u.side && v.state !== 'gone' && v.men.length) u.near = Math.min(u.near, Math.hypot(v.cx - u.cx, v.cy - u.cy) - v.r - r);
    if (this.sky === 'fog') u.seen = !u.side || u.near < (u.seen ? 46 : 41);
    u.pelt *= Math.exp(-dt / 10);
    u.free = u.order === 'attack' && u.foe && this.apart(u, u.foe) > 3 ? Math.max(0, u.free - dt) : 0;
    u.r = r; u.lag = lag / n; u.contact = near / n; u.calm += dt; u.since += dt;
    // spears that stand still make a wall by themselves when somebody comes
    if (u.kind === 'spear' && u.state === 'ok' && u.order === 'hold' && u.near < 24 && !u.on) { u.on = 1; this.say('skill', u.cx, u.cy, u); }
    if (u.on > 0 && s.skill.secs) u.on = Math.max(0, u.on - dt);
    if (u.rest > 0) u.rest = Math.max(0, u.rest - dt);
    if (this.deploy) { this.march(u, s, dt * 1.6); this.rank(u, s.gap); return; }

    if (u.state === 'rout') {
      if (u.side ? u.cy > FIELD.north + 22 : u.cy < FIELD.south - 18) { u.state = 'gone'; return; }
      if (u.since > 7 && !u.rallied && n > u.total * 0.4 && !this.units.some((v) => v.side !== u.side && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 32)) this.rally(u);
      return;
    }
    if (u.home && (Math.abs(u.cx) > FIELD.x - 5 || u.cy < FIELD.south + 6)) { u.state = 'gone'; this.say('away', u.cx, u.cy, u); return; }
    // ---- nerve
    const steady = this.units.some((v) => v.side === u.side && v.kind === 'general' && v !== u && v.state === 'ok' && Math.hypot(v.cx - u.cx, v.cy - u.cy) < 34);
    const top = s.morale * u.grade * (0.45 + 0.55 * (n / u.total));
    if (u.contact < 0.08 && u.calm > 3) u.morale = Math.min(top, u.morale + (steady ? 3 : 1.6) * dt);
    if (u.contact > 0.15) {
      const crowd = this.units.reduce((k, v) => k + (v.side !== u.side && v.state === 'ok' && v.foe === u && v.contact > 0.1 ? 1 : 0), 0);
      u.morale -= Math.max(0, crowd - 1) * (steady ? 0.7 : 1.1) * dt;
    }
    if ((u.kind === 'sword' || u.kind === 'ranger') && u.on) u.morale = Math.max(u.morale, 12);
    if (u.morale <= 0 || n <= u.total * 0.12) { this.rout(u); return; }
    this.march(u, s, dt);
    this.rank(u, s.gap);
  }
  /** Works out everybody's place in the ranks. Same sums as `slot`, for the whole unit at once. */
  private rank(u: Unit, gap: number): void {
    const n = u.men.length, rows = Math.ceil(n / u.cols), c = Math.cos(u.f), q = Math.sin(u.f);
    for (const m of u.men) {
      const row = Math.floor(m.slot / u.cols), side = ((m.slot % u.cols) - ((row === rows - 1 ? n - row * u.cols : u.cols) - 1) / 2) * gap, ahead = ((rows - 1) / 2 - row) * gap;
      m.sx = u.x + q * side + c * ahead; m.sy = u.y - c * side + q * ahead;
    }
  }
  private rout(u: Unit): void {
    u.state = 'rout'; u.since = 0; u.home = false; u.order = 'hold'; u.foe = null; u.on = 0; u.boards = 0;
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
      if (s.range && !(u.kind === 'ranger' && u.on) && u.men.reduce((n, m) => n + m.ammo, 0) > u.men.length * 0.5) stop = this.range(u) * 0.86; // nearly out: knives
    }
    const far = Math.hypot(gx - u.x, gy - u.y); let round = false;
    if (this.bar) { const w = this.way(u.x, u.y, gx, gy, 0, u.side); if (Math.hypot(w.x - gx, w.y - gy) > 1.5) { round = far > stop; gx = w.x; gy = w.y; } }
    const d = round ? Math.max(0.1, Math.hypot(gx - u.x, gy - u.y)) : far; if (round) stop = 0;
    if (u.order === 'move' && u.path.length && d < 3) { const p = u.path.shift()!; u.tx = p.x; u.ty = p.y; return; }
    // on the way to somebody: go for them once they're close, or in range
    if (u.order === 'move' && u.then && ((u.path.length === 0 && d < 5) || Math.hypot(u.then.cx - u.cx, u.then.cy - u.cy) - u.then.r - u.r < (s.range ? this.range(u) * 0.4 : 5))) { this.attack(u, u.then); return; }
    if (!round && d <= stop + 0.05) {
      if (u.order === 'move') { u.order = 'hold'; if (u.turned) { u.turned = false; const foe = this.closest(u); if (foe) { u.f = Math.atan2(foe.cy - u.cy, foe.cx - u.cx); this.dress(u); } } }
      return;
    }
    if (u.order === 'move' && u.turned) u.f += clamp(turn(u.f, Math.atan2(gy - u.y, gx - u.x)), -1.8 * dt, 1.8 * dt);
    let v = this.pace(u, s) * (u.order === 'attack' && !u.free && u.contact > 0.12 ? 0.22 : 1);
    if (u.lag > 3.5) v *= clamp(1.7 - u.lag / 5, 0.15, 1);
    const k = Math.min(d - stop, v * dt) / d;
    u.x += (gx - u.x) * k; u.y += (gy - u.y) * k;
  }
  private closest(u: Unit): Unit | null { let b: Unit | null = null; for (const v of this.units) if (v.side !== u.side && v.state === 'ok' && (!b || Math.hypot(v.cx - u.cx, v.cy - u.cy) < Math.hypot(b.cx - u.cx, b.cy - u.cy))) b = v; return b; }
  private pace(u: Unit, s: Stat): number {
    let v = s.speed * u.pace;
    if (u.kind === 'spear' && u.on) v *= 0.5;
    if (u.boards) v *= 0.9;
    if ((u.kind === 'sword' || u.kind === 'ranger' || u.kind === 'horse' || u.kind === 'guard') && u.on) v *= 1.3;
    return v;
  }

  private man(m: Man, u: Unit, s: Stat, dt: number): void {
    m.px = m.x; m.py = m.y; m.blow += dt; m.hurt += dt; m.cd -= dt; m.think -= dt;
    const rout = u.state === 'rout', wall = u.kind === 'spear' && u.on > 0;
    if (m.foe && (m.foe.dead || m.foe.u.state === 'gone')) m.foe = null;
    if (u.near > 14) m.foe = null;
    else if (!rout && m.think <= 0) {
      m.think = 0.25 + this.rand() * 0.15;
      m.foe = this.nearest(m, wall || u.free || u.order === 'move' ? s.reach + 1.2 : u.order === 'attack' ? 7.5 : 5.5);
    }
    let gx: number, gy: number, max = this.pace(u, s) * 1.25, still = false;
    if (rout) { gx = m.x + (m.x - u.cx) * 0.1; gy = u.side ? 200 : -200; max = s.speed * 1.12; m.foe = null; if (this.bar) ({ x: gx, y: gy } = this.way(m.x, m.y, gx, gy, hash(m.id) * 2 - 1, u.side)); }
    else {
      gx = m.sx; gy = m.sy;
      if (m.foe) {
        const d = dist(m, m.foe) - STATS[m.foe.u.kind].r - s.r;
        if (d <= s.reach) {
          if (m.cd <= 0) { this.strike(m, m.foe); m.cd = s.every * PACE * (0.8 + this.rand() * 0.4); }
          still = u.order !== 'move' && !u.free && d < s.reach * 0.8;
        } else if (u.order !== 'move' && !u.free && !wall && Math.hypot(m.foe.x - m.sx, m.foe.y - m.sy) < (u.order === 'attack' ? 16 : 7)) { gx = m.foe.x; gy = m.foe.y; }
      } else if (s.range) this.shoot(m, u, s, dt);
      if (this.bar && !still) {
        ({ x: gx, y: gy } = this.way(m.x, m.y, gx, gy, hash(m.id) * 1.8 - 0.9, u.side)); const g = this.knock as Gap | null;
        if (g) { g.hp -= dt * (s.mounted ? 0.4 : u.kind === 'giant' ? 12 : 1); if (m.cd <= 0) { m.blow = 0; m.cd = s.every; this.say('clash', m.x, m.y + 1, u, Math.PI / 2); } if (g.hp <= 0) this.say('gate', g.x, barY(g.x), u); }
      }
    }
    // ---- feet
    let dx = gx - m.x, dy = gy - m.y;
    const d = Math.hypot(dx, dy);
    if (still || d < 0.12) { dx = dy = 0; } else { const v = Math.min(max, d * 3.2) / d; dx *= v; dy *= v; }
    if (inStream(m.x, m.y)) { dx *= 0.5; dy *= 0.5; if (d > 1 && this.rand() < dt * 1.5) this.say('splash', m.x, m.y, u); }
    else if (inWet(m.x, m.y)) { const k = s.mounted ? 0.45 : 0.6; dx *= k; dy *= k; if (d > 1 && this.rand() < dt * 0.6) this.say('splash', m.x, m.y, u); }
    else if (inWoods(m.x, m.y)) { const k = s.mounted ? 0.5 : 0.8; dx *= k; dy *= k; }
    const grip = Math.min(1, (s.mounted ? 3.5 : 8) * dt);
    m.vx += (dx - m.vx) * grip; m.vy += (dy - m.vy) * grip;
    m.x += m.vx * dt; m.y += m.vy * dt;
    const going = Math.hypot(m.vx, m.vy);
    m.run = clamp(m.run + (going > s.speed * 0.75 && !still ? 0.9 : -1.6) * dt, 0, 1);
    m.walk += going * dt * (s.mounted ? 1.5 : 2.6);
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
    if (this.bar) this.keep(m);
    const look = m.foe && !rout ? Math.atan2(m.foe.y - m.y, m.foe.x - m.x) : going > 1.1 ? Math.atan2(m.vy, m.vx) : u.f;
    m.f += clamp(turn(m.f, look), -9 * dt, 9 * dt);
  }

  private nearest(m: Man, far: number): Man | null {
    const k = Math.ceil(far / CELL), cx = Math.floor((m.x - GX) / CELL), cy = Math.floor((m.y - GY) / CELL);
    let best: Man | null = null, bd = far * far;
    for (let j = Math.max(0, cy - k); j <= Math.min(GH - 1, cy + k); j++) for (let i = Math.max(0, cx - k); i <= Math.min(GW - 1, cx + k); i++) for (const o of this.grid[j * GW + i]) {
      if (o.u.side === m.u.side || o.dead) continue;
      const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2 + (o.u.state === 'rout' ? 12 : 0);
      if (d < bd && !(land.wall !== null && this.walled(m.x, m.y, o.x, o.y))) { bd = d; best = o; }
    }
    return best;
  }

  private strike(a: Man, b: Man): void {
    const A = STATS[a.u.kind], B = STATS[b.u.kind], au = a.u, bu = b.u;
    a.blow = 0;
    const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1, front = (dx * Math.cos(bu.f) + dy * Math.sin(bu.f)) / d;
    let atk = A.atk + (au.grade - 1) * 45, def = B.def + (bu.grade - 1) * 45, dmg = A.dmg, p = BLOW;
    if ((au.kind === 'sword' || au.kind === 'ranger') && au.on) { atk += 22; dmg *= 1.2; }
    if (au.kind === 'guard' && au.on) { atk += 16; b.vx -= (dx / d) * 3.4; b.vy -= (dy / d) * 3.4; bu.morale -= 0.16; } // step by step, they drive them back
    if (au.kind === 'spear' && au.on) atk += 14;
    if (bu.state === 'rout') { def = 0; dmg *= 1.5; }
    else if (bu.bare > 1) def *= 0.4;
    else if (front < -0.35) def *= 0.25;
    else if (front < 0.35) def *= 0.6;
    const wall = front >= 0.35 && bu.state === 'ok' && bu.bare === 1 && (bu.kind === 'spear' ? bu.on > 0 : bu.kind === 'guard' && bu.free <= 0);
    if (wall) def += bu.kind === 'guard' ? 20 : 34;
    if (au.kind === 'spear' && B.mounted) dmg *= 2;
    if (inStream(a.x, a.y) || inWet(a.x, a.y)) atk -= 16;
    if (A.mounted && inWoods(a.x, a.y)) atk -= 24;
    p += (atk - def) / 130 + clamp((height(a.x, a.y) - height(b.x, b.y)) * 0.05, -0.12, 0.12);
    if (a.run > 0.45 && A.charge > 0.2) {
      if ((bu.kind === 'spear' || bu.kind === 'guard') && A.mounted && front >= 0.35 && bu.state === 'ok' && bu.bare === 1) { this.hurt(a, bu.kind === 'guard' ? 95 : wall ? 150 : 65, bu, 'blade', front); } // ran onto the spears
      if (!wall) {
        dmg *= 1 + A.charge * a.run * (au.kind === 'horse' && au.on ? 1.35 : 1); p += 0.3 * a.run;
        const k = A.mounted ? 5.5 : 2;
        b.vx -= (dx / d) * k; b.vy -= (dy / d) * k;
        if (A.mounted) { bu.morale -= 0.8; this.say('charge', b.x, b.y, au); }
        else if (A.charge > 0.5) bu.morale -= au.on ? 0.55 : 0.2; // men with swords coming at a run: that's what breaks a line
      }
      a.run = 0;
    }
    if (this.rand() < 0.5) this.say('clash', (a.x + b.x) / 2, (a.y + b.y) / 2, au, a.f);
    if (au.kind === 'giant') { // a club takes everyone it meets
      for (const o of this.around(b.x, b.y, 2.1)) if (o.u.side !== au.side) { o.vx -= (dx / d) * 7; o.vy -= (dy / d) * 7; if (this.rand() < 0.6) this.hurt(o, dmg * 0.7, au, 'blade', front); }
      return;
    }
    if (this.rand() < clamp(p, 0.03, 0.92)) this.hurt(b, dmg * (0.75 + this.rand() * 0.5), au, 'blade', front);
  }
  private around(x: number, y: number, r: number): Man[] {
    const got: Man[] = [], cx = Math.floor((x - GX) / CELL), cy = Math.floor((y - GY) / CELL), k = Math.ceil(r / CELL);
    for (let j = Math.max(0, cy - k); j <= Math.min(GH - 1, cy + k); j++) for (let i = Math.max(0, cx - k); i <= Math.min(GW - 1, cx + k); i++) for (const o of this.grid[j * GW + i]) if (!o.dead && (o.x - x) ** 2 + (o.y - y) ** 2 < r * r) got.push(o);
    return got;
  }

  /** `at`: where an arrow or a bullet came from. */
  private hurt(b: Man, dmg: number, by: Unit, how: 'blade' | 'arrow' | 'fire' | 'gun', front = 1, at?: Pt): void {
    if (b.dead) return;
    const u = b.u;
    if (u.boards && at && (at.x - b.x) * Math.cos(u.f) + (at.y - b.y) * Math.sin(u.f) > 0.3 * dist(at, b)) { // into the wood, unless it comes from the side
      dmg *= how === 'gun' ? 0.6 : how === 'fire' ? 0.6 : 0.28; if (how === 'fire' && (u.boards = Math.max(0, u.boards - 1.6 / u.total)) === 0) this.say('burnt', u.cx, u.cy, u);
    } if (STATS[u.kind].plate && how !== 'blade') dmg *= how === 'gun' ? 0.75 : 0.5;
    b.hp -= dmg * u.bare; b.hurt = 0;
    if (how === 'gun') u.morale -= 0.25; else if (how === 'fire') u.morale -= 0.45;
    if (front < -0.35 && u.state === 'ok') u.morale -= 0.35;
    if (b.hp > 0) return;
    b.dead = true; by.kills++; if (how !== 'blade') { by.shot++; u.pelt++; }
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
    u.morale -= (100 / u.total) * 1.05 * u.bare * (how === 'gun' ? 1.3 : how === 'fire' ? 1.2 : 1) * (front < -0.35 ? 1.6 : front < 0.35 ? 1.25 : 1) * (guarded ? 0.72 : 1);
    if (by.state === 'ok') by.morale = Math.min(STATS[by.kind].morale, by.morale + 0.35);
  }

  // ---- bows and guns
  private shoot(m: Man, u: Unit, s: Stat, dt: number): void {
    const far = this.range(u), wet = this.sky === 'rain'; m.load -= dt * u.haste * (u.on && u.kind === 'gun' ? 2.4 : 1) * (wet ? (u.kind === 'gun' ? 0.4 : 0.85) : 1);
    if (m.load > 0 || m.ammo <= 0 || this.deploy || (u.kind === 'ranger' && u.on > 0) || (u.quiet && !u.foe) || u.order === 'move' || Math.hypot(m.vx, m.vy) > 1.2) return;
    const t = u.foe && u.foe.state === 'ok' && u.foe.r - Math.hypot(u.foe.cx - m.x, u.foe.cy - m.y) > -far ? u.foe : this.mark(u, far);
    if (!t || !t.men.length) return;
    const v = t.men[Math.floor(this.rand() * t.men.length)], d = dist(m, v);
    if (d > far * 1.12) return;
    const h0 = height(m.x, m.y), h1 = height(v.x, v.y);
    if (u.kind === 'gun') {
      if (u.side !== land.holder && this.walled(m.x, m.y, v.x, v.y)) { m.load = 0.5; return; } // only whoever holds it has loopholes
      // bullets fly straight: friends in front block them, unless you stand well above
      if (h0 - h1 < 3.2) for (const k of [3, 6, 10, 15]) if (k < d - 3) for (const o of this.around(m.x + ((v.x - m.x) / d) * k, m.y + ((v.y - m.y) / d) * k, 0.9)) if (o.u !== u && o.u.side === u.side) { m.load = 0.4; return; }
      m.load = s.reload! * LOADING * (0.9 + this.rand() * 0.2);
      this.say('gun', m.x, m.y, u, Math.atan2(v.y - m.y, v.x - m.x));
      if (this.rand() < 0.78 - 0.5 * (d / s.range!) - (inWoods(v.x, v.y) ? 0.2 : 0)) this.hurt(v, s.shot! * (0.8 + this.rand() * 0.5), u, 'gun', 1, m);
    } else {
      m.load = s.reload! * LOADING * (0.85 + this.rand() * 0.3);
      const T = 0.5 + d / 42, off = 0.9 + d * 0.034, lead = t.order === 'hold' ? 0 : T * 0.8;
      this.say('bow', m.x, m.y, u);
      this.shots.push({ x0: m.x, y0: m.y, h0: h0 + 2, x1: v.x + v.vx * lead + (this.rand() - 0.5) * 2 * off, y1: v.y + v.vy * lead + (this.rand() - 0.5) * 2 * off, h1, t: 0, T, side: u.side, u, fire: u.kind === 'bow' && u.on > 0 && !wet });
    }
    m.ammo--; m.blow = 0;
  }
  /** Who a unit shoots at by itself: the nearest in range, and not into your own men if it can help it. */
  private mark(u: Unit, far: number): Unit | null {
    let best: Unit | null = null, bd = 1e9;
    for (const v of this.units) {
      if (v.side === u.side || v.state !== 'ok' || !v.men.length) continue;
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
      if (a.side !== land.holder && land.wall !== null && (a.y0 - land.wall) * (a.y1 - land.wall) < 0 && Math.abs(a.y1 - land.wall) < 9 && this.rand() < 0.45) continue; // close behind the wall
      const hit = this.around(a.x1, a.y1, 1.15)[0]; // arrows don't care whose side you're on
      if (hit && this.rand() < 0.75) this.hurt(hit, STATS[a.u.kind].shot! * (a.fire ? 1.35 : 1) * (0.7 + this.rand() * 0.6) * (hit.u.kind === 'giant' ? 0.6 : 1) * (this.sky === 'rain' ? 0.8 : 1), a.u, a.fire ? 'fire' : 'arrow', 1, { x: a.x0, y: a.y0 });
    }
    this.shots.length = n;
  }
}
