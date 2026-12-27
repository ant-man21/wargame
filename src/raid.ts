// The skirmish: his army on the march, in a long line down a road through the woods, and 50 of yours beside it.
// Nobody looks for you until you shoot or step out. Then whoever you hit turns round, and his riders come looking.
import { FIELD, inWoods, roadX } from './land.ts';
import type { Muster, Sim, Unit } from './sim.ts';
import { type Kind, STATS, shoots } from './units.ts';
import { type Pt, clamp, dist } from './util.ts';

/** How long until it's too dark, how fast they march, and how long after your first shot his riders get there. */
export const DUSK = 120;
const WALK = 3.1, RIDERS = 21, FAR = 1e9;
/** How much worse a blow is for somebody with his helmet on his back, how long they need to sort themselves out, and how far they can shoot at men among the trees. */
const BARE = 2, STUNNED = 4.5, BLIND = 34;
/** Fifty men without baggage are quicker than they'd be in a battle. The heavier they are, the less. */
export const LIGHT: Partial<Record<Kind, number>> = { bow: 1.35, spear: 1.25, sword: 1.15, ranger: 1.1, gun: 1.05 };
const at = (u: Unit) => ({ x: u.cx, y: u.cy }), away = (a: Unit, b: Unit) => dist(at(a), at(b)) - b.r;
/** Down the road from `y` to where they leave the map. */
const road = (y: number): Pt[] => { const out: Pt[] = []; for (let q = y; q > FIELD.south + 9; q -= 9) out.push({ x: roadX(q), y: q }); out.push({ x: roadX(FIELD.south), y: FIELD.south }); return out; };

/** The army you're about to fight, one unit after the other. `tag` says which is which, so the dead can be taken off it. */
export function column(theirs: Muster[]): Muster[] {
  let when = 1; const rank = (k: Kind) => (k === 'guard' || k === 'spear' ? 0 : shoots(k) ? 1 : 2);
  const list = theirs.map((m, tag) => ({ ...m, tag })).filter((m) => m.kind !== 'general'), foot = list.filter((m) => m.kind !== 'horse'), n = foot.length;
  // a long blade in front, and whoever shoots never two in a row if it can be helped
  const front = foot.filter((m) => rank(m.kind) !== 1), soft = foot.filter((m) => rank(m.kind) === 1), line: typeof foot = []; for (let i = 0; line.length < n; i++) { const from = (i % 2 && soft.length) || !front.length ? soft : front; line.push(from.shift()!); }
  const out: Muster[] = line.map((m) => { const cols = clamp(Math.round(m.men! / 13), 4, 7), long = Math.ceil(m.men! / cols) * STATS[m.kind].gap, t = when; when += (long + 8) / WALK; return { kind: m.kind, men: m.men, grade: m.grade, boards: m.boards, tag: m.tag, cols, x: roadX(FIELD.north), y: FIELD.north, at: t + long / 2 / WALK, pace: WALK / STATS[m.kind].speed }; });
  list.filter((m) => m.kind === 'horse').forEach((m, i) => { const up = i % 2 ? -1 : 1; out.push({ kind: 'horse', men: m.men, grade: m.grade, tag: m.tag, x: roadX(up * 88), y: up * 88, at: FAR, cols: 5 }); });
  return out;
}

export class Column {
  /** When they first knew about you. */
  alarm = 0;
  private sim: Sim; private wait = 0;
  /** Whoever stopped to deal with you: until when, and with whom. */
  private busy = new Map<Unit, { till: number; foe: Unit; up: boolean }>(); private queued = new Set<Unit>();
  private spotted = new Map<Unit, number>();
  constructor(sim: Sim) { this.sim = sim; for (const u of sim.standing(0)) { u.quiet = true; u.hidden = inWoods(u.cx, u.cy); } }

  update(dt: number): void {
    const sim = this.sim, t = sim.time; if (sim.deploy || sim.winner !== null || (this.wait -= dt) > 0) return; this.wait = 0.4;
    const yours = sim.standing(0), foot = sim.standing(1).filter((u) => u.kind !== 'horse').sort((a, b) => a.cy - b.cy), riders = sim.standing(1).filter((u) => u.kind === 'horse'), dark = sim.goal.kind === 'raid' && t > sim.goal.secs;
    for (const v of yours) { const near = Math.min(99, ...foot.concat(riders).map((u) => away(v, u) - v.r)); if (near < (inWoods(v.cx, v.cy) ? 9 : 40) || v.contact > 0.02 || v.men.some((m) => m.blow < 0.5 && shoots(v.kind))) this.spotted.set(v, t); }
    const known = (v: Unit, secs = 9) => v.state === 'ok' && t - (this.spotted.get(v) ?? -99) < secs, seen = yours.filter((v) => known(v));
    for (const v of yours) { v.quiet = !this.alarm; v.hidden = !known(v, 5) && inWoods(v.cx, v.cy); }
    const nearest = (u: Unit, list: Unit[]) => list.reduce<Unit | null>((b, v) => (!b || dist(at(u), at(v)) < dist(at(u), at(b)) ? v : b), null);
    const hit = foot.filter((u) => u.pelt > 0.8 || u.contact > 0.03);
    if (!this.alarm && (hit.length || seen.some((v) => foot.some((u) => away(u, v) < 26)))) { this.alarm = t; sim.later.filter((m) => m.at === FAR).forEach((m, i) => { m.at = t + RIDERS + i * 9; }); if (foot[0]) sim.cry('alarm', hit[0] ?? foot[0]); }
    // ---- the line on the road
    for (const u of foot) {
      const v = nearest(u, seen), d = v ? away(u, v) : 99, b = this.busy.get(u), hurt = u.pelt > 0.8 || u.contact > 0.03;
      if (b && !b.up) { if (t < b.till) continue; this.busy.delete(u); u.bare = 1; if (v && !dark && this.answer(u, v, d, hurt)) continue; this.on(u); continue; }
      if (b && (t > b.till || !known(b.foe, 12) || dark) && u.contact < 0.05) { this.busy.delete(u); if (!(hurt && v && shoots(u.kind)) || dark) { this.on(u); continue; } }
      if (this.busy.has(u)) continue;
      const mates = v ? [...this.busy.values()].filter((q) => q.foe === v).length : 0, help = !!v && !hurt && mates < 2 && (u.kind === 'sword' || shoots(u.kind)) && hit.some((h) => dist(at(h), at(u)) < 34);
      if (v && !dark && (hurt || d < 13 || help)) {
        this.queued.delete(u);
        if (u.bare > 1) { if (u.contact < 0.03) sim.hold(u); this.busy.set(u, { till: t + (help ? STUNNED * 1.6 : STUNNED), foe: v, up: false }); continue; } // where did that come from?
        if (this.answer(u, v, d, hurt)) continue;
      }
      // nobody walks into the back of the unit in front
      const long = (q: Unit) => (Math.ceil(q.men.length / q.cols) * 1.5) / 2, ahead = foot.filter((q) => q !== u && q.cy < u.cy && Math.abs(q.cx - roadX(q.cy)) < 8).pop(), gap = ahead ? u.cy - long(u) - ahead.cy - long(ahead) : 99;
      if (u.home && gap < 3) { sim.hold(u); this.queued.add(u); } else if (!u.home && (!this.queued.has(u) || gap > 6)) this.on(u);
    }
    // whoever is still to come waits until there's room on the road
    if (foot.some((u) => u.cy + u.r > FIELD.north - 10)) for (const m of sim.later) if (m.at !== FAR && m.kind !== 'horse') m.at = m.at! + 0.4;
    // ---- his riders: at whoever they can see, best of all in the open
    for (const u of riders) {
      const open = seen.filter((v) => !inWoods(v.cx, v.cy)), v = nearest(u, open.length ? open : seen);
      if (v && !dark) { if (u.foe !== v || u.order !== 'attack') sim.attack(u, v); if (!u.rest && !u.on && away(u, v) < 26) sim.skill(u); }
      else if (u.order !== 'move' && u.contact < 0.05) { const y = clamp(u.cy + (u.id % 2 ? 26 : -26), -60, 60); sim.follow(u, [{ x: roadX(y), y }], null); }
    }
  }
  /** What a unit does about you once it has turned round: false if there's nothing it can do. */
  private answer(u: Unit, v: Unit, d: number, hurt: boolean): boolean {
    const sim = this.sim, t = sim.time, wall = u.kind === 'spear' || u.kind === 'guard', reach = shoots(u.kind) ? Math.min(sim.range(u), inWoods(v.cx, v.cy) ? BLIND : 99) : wall ? 24 : 46; u.pace = 1;
    if (d < reach) { sim.attack(u, v); this.busy.set(u, { till: t + (shoots(u.kind) ? 13 : 15), foe: v, up: true }); return true; }
    if (hurt && wall) { sim.go({ u, ...at(u), f: Math.atan2(v.cy - u.cy, v.cx - u.cx), cols: Math.round(u.cols * 1.8) }); this.busy.set(u, { till: t + 8, foe: v, up: true }); return true; } // shoulder to shoulder
    return false;
  }
  private on(u: Unit): void { this.queued.delete(u); u.bare = BARE; u.pace = WALK / STATS[u.kind].speed; u.cols = clamp(Math.round(u.men.length / 13), 4, 7); this.sim.leave(u, road(u.cy - 5)); }
}
