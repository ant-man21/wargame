// The computer's general. Thinks once in a while and gives the same orders you can.
import type { Side, Sim, Unit } from './sim.ts';
import { STATS, shoots } from './units.ts';
import { land } from './land.ts';
import { dist } from './util.ts';

const at = (u: Unit) => ({ x: u.cx, y: u.cy });

export class Captain {
  private wait = 0.5; private side: Side; private sim: Sim;
  /** Where each unit has got to in the plan. */
  private stage = new Map<Unit, number>();
  private second = false;
  constructor(sim: Sim, side: Side) { this.sim = sim; this.side = side; }

  update(dt: number): void {
    if (this.sim.deploy || this.sim.winner !== null || (this.wait -= dt) > 0) return;
    this.wait = 0.8;
    const sim = this.sim, mine = sim.standing(this.side), foes = sim.standing(this.side ? 0 : 1);
    if (!mine.length || !foes.length) return;
    const up = this.side ? -1 : 1, first = mine.filter((u) => u.wave === 1), away = (u: Unit) => Math.min(...foes.map((f) => dist(at(u), at(f))));
    // the reserve comes on when the first line has had its go
    if (!this.second && (sim.time > 60 || first.length <= 3)) this.second = true;
    const busy = new Map<Unit, number>();
    for (const u of mine) if (u.foe) busy.set(u.foe, (busy.get(u.foe) ?? 0) + 1);

    for (const u of mine) {
      if (u.wave === 2 && !this.second && away(u) > 26) continue;
      if (u.post) { // stays where it was put, until you're upon it or it has taken enough of your arrows
        const in_ = land.wall === null ? foes : foes.filter((f) => f.cy > land.wall! - 3), close = Math.min(99, ...in_.map((f) => dist(at(f), at(u)) - f.r));
        if (close > (shoots(u.kind) ? 9 : u.kind === 'horse' ? 34 : 19) && u.contact < 0.05 && u.men.length > u.total * (land.wall === null ? 0.72 : 0.5)) continue;
        u.post = false; this.stage.set(u, u.kind === 'horse' ? 2 : 1);
      }
      if (u.rush && !this.stage.has(u)) this.stage.set(u, u.kind === 'horse' ? 2 : 1);
      const near = away(u), stage = this.stage.get(u) ?? 0, s = STATS[u.kind];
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
        if (!u.rest && near < (u.kind === 'ranger' ? 14 : s.range! * 0.8)) sim.skill(u);
        continue;
      }
      // told to take a place: half of them go straight for it
      const g = sim.goal; if (g.kind === 'keep' && u.id % 2 && near > 14 && sim.time > 25) { if (Math.hypot(u.cx - g.x, u.cy - g.y) > 6 && (u.order !== 'move' || Math.hypot(u.tx - g.x, u.ty - g.y) > 9)) sim.go({ u, x: g.x, y: g.y, f: up * Math.PI / 2, cols: u.cols }); continue; }
      // foot: come on together, then each picks a fight
      if (stage === 0) {
        const line = this.side ? Math.max(...foes.map((f) => f.cy)) + 34 : Math.min(...foes.map((f) => f.cy)) - 34;
        if (near > 44 && Math.abs(u.cy - line) > 6) { if (u.order !== 'move') sim.go({ u, x: u.cx * 0.92, y: line, f: up * Math.PI / 2, cols: u.cols }); continue; }
        this.stage.set(u, 1);
      }
      if (!u.foe || u.foe.state !== 'ok' || (u.contact < 0.05 && dist(at(u), at(u.foe)) > near + 14)) this.go(u, this.pick(u, foes, busy));
      if (u.kind !== 'spear' && near < 12 && !u.rest) sim.skill(u);
    }
  }
  private go(u: Unit, t: Unit): void { this.sim.attack(u, t); }
  private pick(u: Unit, foes: Unit[], busy: Map<Unit, number>): Unit {
    const score = (f: Unit) => dist(at(u), at(f)) + 13 * (busy.get(f) ?? 0) + (u.kind === 'spear' && STATS[f.kind].mounted ? -12 : 0) + (STATS[u.kind].mounted && f.kind === 'spear' ? 40 : 0) + (f.kind === 'general' ? 10 : 0);
    const t = foes.reduce((b, f) => (score(f) < score(b) ? f : b));
    busy.set(t, (busy.get(t) ?? 0) + 1);
    return t;
  }
}
