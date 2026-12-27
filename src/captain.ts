// The computer's general. Thinks once in a while and gives the same orders you can. He answers what you do: he won't stand under
// your arrows, and what he knows about you from earlier battles (`knows`) changes how he fights this one.
import type { Side, Sim, Unit } from './sim.ts';
import { STATS, type Trick, shoots } from './units.ts';
import { land } from './land.ts';
import { dist } from './util.ts';

/** How well he knows each of your tricks, 0 to 1. */
export type Knows = Partial<Record<Trick, number>>;
const at = (u: Unit) => ({ x: u.cx, y: u.cy }), foot = (u: Unit) => !shoots(u.kind) && u.kind !== 'horse' && u.kind !== 'general';

export class Captain {
  private wait = 0.5; private side: Side; private sim: Sim; private knows: Knows;
  /** Where each unit has got to in the plan. */
  private stage = new Map<Unit, number>();
  private second = false;
  /** Under your arrows: when he came out at you, and when he pulled back. */
  private out = 0; private back = 0;
  /** Keeps your riders off his archers. */
  private shepherd: Unit | null = null;
  constructor(sim: Sim, side: Side, knows: Knows = {}) { this.sim = sim; this.side = side; this.knows = knows; }

  update(dt: number): void {
    if (this.sim.deploy || this.sim.winner !== null || (this.wait -= dt) > 0) return;
    this.wait = 0.8;
    const sim = this.sim, mine = sim.standing(this.side), foes = sim.standing(this.side ? 0 : 1);
    if (!mine.length || !foes.length) return;
    const up = this.side ? -1 : 1, first = mine.filter((u) => u.wave === 1), away = (u: Unit) => Math.min(...foes.map((f) => dist(at(u), at(f)))), knows = this.knows;
    // the reserve comes on when the first line has had its go
    if (!this.second && (sim.time > 60 || first.length <= 3)) this.second = true;
    const busy = new Map<Unit, number>();
    for (const u of mine) if (u.foe) busy.set(u.foe, (busy.get(u.foe) ?? 0) + 1);
    this.pelted(mine, foes);
    // your riders have hurt him before: somebody with a long blade stays beside his archers
    const flock = mine.filter((u) => shoots(u.kind) && !u.post);
    if (knows.horse && flock.length && (!this.shepherd || this.shepherd.state !== 'ok')) this.shepherd = mine.filter((u) => (u.kind === 'spear' || u.kind === 'guard') && !u.post && u.contact < 0.05).sort((a, b) => dist(at(a), at(flock[0])) - dist(at(b), at(flock[0])))[0] ?? null;
    // your spears have: his archers go first, and the rest wait for them
    const patient = !!knows.wall && sim.time < 26 + 22 * knows.wall && flock.length > 0 && flock.some((u) => u.men.some((m) => m.ammo > 1)) && !mine.some((u) => foot(u) && u.contact > 0.1);

    for (const u of mine) {
      if (u.wave === 2 && !this.second && away(u) > 26) continue;
      if (u.post) { // stays where it was put, until you're upon it or it has taken enough of your arrows
        const in_ = land.wall === null ? foes : foes.filter((f) => f.cy > land.wall! - 3), close = Math.min(99, ...in_.map((f) => dist(at(f), at(u)) - f.r));
        if (close > (shoots(u.kind) ? 9 : u.kind === 'horse' ? 34 : 19) && u.contact < 0.05 && u.men.length > u.total * (land.wall === null ? 0.72 : 0.5)) continue;
        u.post = false; this.stage.set(u, u.kind === 'horse' ? 2 : 1);
      }
      if (u.rush && !this.stage.has(u)) this.stage.set(u, u.kind === 'horse' ? 2 : 1);
      const near = away(u), stage = this.stage.get(u) ?? 0;
      if (u.kind === 'general') { // stays behind the fight, and comes when it's the last or cornered
        if (mine.length <= 2 || near < 16) this.go(u, this.pick(u, foes, busy));
        else {
          const line = mine.filter((v) => v !== u), y = line.reduce((n, v) => n + v.cy, 0) / line.length - up * 24, x = line.reduce((n, v) => n + v.cx, 0) / line.length;
          if (Math.hypot(u.cx - x, u.cy - y) > 14 && u.order !== 'move') sim.go({ u, x, y, f: (up * Math.PI) / 2, cols: u.cols });
          if (!u.rest && sim.units.some((v) => v.side === this.side && v.state === 'rout' && dist(at(v), at(u)) < 42)) sim.skill(u);
        }
        continue;
      }
      if (u.kind === 'horse') { // round the side first, then into the bows, the guns or somebody's back
        if (stage === 0) { const x = u.cx < 0 ? -50 : 50, y = foes.reduce((n, f) => n + f.cy, 0) / foes.length - up * 12; sim.go({ u, x, y, f: up * Math.PI / 2, cols: u.cols }); this.stage.set(u, 1); continue; }
        if (stage === 1 && u.order === 'move' && near > 14) continue;
        this.stage.set(u, 2);
        if (!u.foe || u.foe.state !== 'ok') {
          const prey = foes.filter((f) => shoots(f.kind) || f.contact > 0.15);
          this.go(u, this.pick(u, prey.length ? prey : foes, busy));
        }
        if (near < 30 && !u.rest) sim.skill(u);
        continue;
      }
      if (shoots(u.kind) && !(u.kind === 'ranger' && u.on)) {
        const t = foes.reduce((b, f) => (dist(at(f), at(u)) < dist(at(b), at(u)) ? f : b));
        if (u.foe !== t || u.order !== 'attack') sim.attack(u, t);
        if (!u.rest && near < (u.kind === 'ranger' ? 14 : sim.range(u) * 0.8)) sim.skill(u);
        continue;
      }
      if (u === this.shepherd && flock.length) {
        const wolf = foes.filter((f) => STATS[f.kind].mounted && flock.some((v) => dist(at(v), at(f)) < 46)).sort((a, b) => dist(at(a), at(u)) - dist(at(b), at(u)))[0], ward = flock.reduce((a, b) => (dist(at(a), at(u)) < dist(at(b), at(u)) ? a : b));
        if (wolf) { if (u.foe !== wolf) this.go(u, wolf); continue; }
        if (near > 18) { const x = ward.cx + (ward.cx > 0 ? 1 : -1) * 9, y = ward.cy + up * 5; if (Math.hypot(u.cx - x, u.cy - y) > 8 && (u.order !== 'move' || Math.hypot(u.tx - x, u.ty - y) > 8)) sim.go({ u, x, y, f: up * Math.PI / 2, cols: u.cols }); continue; }
      }
      // told to take a place: half of them go straight for it
      const g = sim.goal; if (g.kind === 'keep' && u.id % 2 && near > 14 && sim.time > 25) { if (Math.hypot(u.cx - g.x, u.cy - g.y) > 6 && (u.order !== 'move' || Math.hypot(u.tx - g.x, u.ty - g.y) > 9)) sim.go({ u, x: g.x, y: g.y, f: up * Math.PI / 2, cols: u.cols }); continue; }
      // foot: come on together, then each picks a fight
      if (stage === 0) {
        const gap = patient ? 56 : 34, line = this.side ? Math.max(...foes.map((f) => f.cy)) + gap : Math.min(...foes.map((f) => f.cy)) - gap;
        if (near > (patient ? 24 : 44) && (patient || Math.abs(u.cy - line) > 6)) { if (Math.abs(u.cy - line) > 6 && u.order !== 'move') sim.go({ u, x: u.cx * 0.92, y: line, f: up * Math.PI / 2, cols: u.cols }); continue; }
        this.stage.set(u, 1);
      }
      // your swords have hurt him before: his long spears stop and let them come
      if (knows.blade && (u.kind === 'spear' || u.kind === 'guard') && near < 30 && u.contact < 0.05 && foes.some((f) => (f.kind === 'sword' || f.kind === 'horse' || (f.kind === 'ranger' && f.on)) && f.foe && dist(at(f), at(u)) < 34)) { if (u.order !== 'hold') sim.hold(u); continue; }
      if (!u.foe || u.foe.state !== 'ok' || (u.contact < 0.05 && dist(at(u), at(u.foe)) > near + 14)) this.go(u, this.pick(u, foes, busy));
      if (u.kind !== 'spear' && near < 12 && !u.rest) sim.skill(u);
    }
  }
  /** He won't have his men stand under arrows they can't answer. First whoever is quick comes out at your archers, all at once.
   *  If that doesn't stop it, the others leave the wall for the yard, where you have to come and get them. After that it's everybody. */
  private pelted(mine: Unit[], foes: Unit[]): void {
    const posted = mine.filter((u) => u.post); if (!posted.length) return;
    const sim = this.sim, t = sim.time, shot = posted.reduce((n, u) => n + u.pelt, 0) / posted.reduce((n, u) => n + u.total, 0), enough = this.knows.shot ? 0.022 : 0.045; if (shot < enough) return;
    const prey = foes.filter((f) => shoots(f.kind) && f.contact < 0.1); if (!prey.length) return;
    const nearest = (u: Unit) => prey.reduce((a, b) => (dist(at(a), at(u)) < dist(at(b), at(u)) ? a : b));
    if (!this.out) {
      const quick = posted.filter((u) => u.kind === 'horse' || u.kind === 'sword' || u.kind === 'giant'), go = quick.length > 1 ? quick : posted.filter((u) => u.kind !== 'general' && !shoots(u.kind));
      this.out = t; if (!go.length) return;
      for (const u of go) { u.post = false; this.stage.set(u, 2); this.go(u, nearest(u)); } sim.cry('sally', go[0]);
    } else if (!this.back && t > this.out + 16 && shot > 0.05) {
      this.back = t; const g = sim.goal; let k = 0;
      if (g.kind !== 'take') { for (const u of posted) if (u.kind !== 'general') { u.post = false; this.stage.set(u, u.kind === 'horse' ? 2 : 1); } sim.cry('sally', posted[0]); return; }
      for (const u of posted) if (u.kind !== 'general') { const i = k++; sim.go({ u, x: g.x + (i % 2 ? 1 : -1) * (6 + 9 * (i >> 1)), y: g.y + (shoots(u.kind) ? 15 : 5), f: -Math.PI / 2, cols: Math.min(u.cols, 14) }); } sim.cry('back', posted[0]);
    } else if (this.back && t > this.back + 22 && shot > 0.05) for (const u of posted) if (u.kind !== 'general') { u.post = false; this.stage.set(u, 2); }
  }
  private go(u: Unit, t: Unit): void { this.sim.attack(u, t); }
  private pick(u: Unit, foes: Unit[], busy: Map<Unit, number>): Unit {
    const round = this.knows.wall ? 34 : 0; // he won't walk onto a wall of spears again if there's anybody else
    const score = (f: Unit) => dist(at(u), at(f)) + 13 * (busy.get(f) ?? 0) + (u.kind === 'spear' && STATS[f.kind].mounted ? -12 : 0) + (STATS[u.kind].mounted && f.kind === 'spear' ? 40 : 0) + (f.kind === 'general' ? 10 : 0) + ((f.kind === 'spear' && f.on) || f.kind === 'guard' ? round : 0);
    const t = foes.reduce((b, f) => (score(f) < score(b) ? f : b));
    busy.set(t, (busy.get(t) ?? 0) + 1);
    return t;
  }
}
