// A battle that plays itself behind the looks: two computer generals, started when it's already lively, over and over.
import { Sim } from './sim.ts';
import { Captain } from './captain.ts';
import { SHOW, type World } from './armies.ts';
import { Fx } from './looks/fx.ts';

const STEP = 1 / 30;
export class Stage {
  sim!: Sim; fx!: Fx; world: World;
  private captains: Captain[] = []; private owed = 0; private seed = 3; private over = 0;
  constructor(world: World) { this.world = world; this.start(); }
  start(): void {
    this.sim = new Sim(...SHOW(this.world), this.seed);
    this.sim.deploy = false;
    // hardier men than in a real fight, so there's time to look
    for (const u of this.sim.units) { u.morale += 60; for (const m of u.men) m.hp *= 2.6; }
    for (const u of this.sim.units) if (u.kind === 'yari' && u.side === 0) this.sim.skill(u);
    this.captains = [new Captain(this.sim, 1), new Captain(this.sim, 0)];
    this.fx = new Fx(this.world === 'yokai' ? 'wisp' : 'petal');
    this.over = 0;
    for (let i = 0; i < 9 * 30; i++) this.tick();
  }
  private tick(): void {
    this.sim.step(STEP);
    for (const c of this.captains) c.update(STEP);
    this.fx.update(this.sim, STEP);
    this.sim.events.length = 0;
  }
  update(dt: number): void {
    for (this.owed = Math.min(0.12, this.owed + dt); this.owed >= STEP; this.owed -= STEP) this.tick();
    if ((this.sim.winner !== null || this.sim.time > 75) && (this.over += dt) > 2.5) { this.seed++; this.start(); }
  }
}
