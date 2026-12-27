// Notes on how a battle was played, so the controls and the odds can be tuned from real games.
// They go into the page's own private store on claude.ai (collection "battles"). Anywhere else nothing is kept.
import type { Sim, Unit } from './sim.ts';

type Db = { doc(path: string): { set(data: object): Promise<unknown> } };
declare global { interface Window { claude?: { use?(name: string): Promise<unknown> } } }
/** Bump it when the controls or the rules change, so battles can be compared. */
export const VERSION = 10;
const MOST = 90_000, EVERY = 5; // characters in one battle's notes; seconds of battle between two looks at every unit

export const called = (u: Unit) => `${u.side ? 'foe-' : ''}${u.kind}${u.id}`;
export const names = (us: Iterable<Unit>) => [...us].map(called).join('+') || 'nobody';

export class Record {
  lines: string[] = [];
  /** null until we know. */
  works: boolean | null = null;
  private db: Db | null = null; private head: object = {}; private id = ''; private size = 0; private from = 0; private next = 0; private saved = 0; private busy = false; private again = false; private told: () => void;

  constructor(told: () => void) {
    this.told = told;
    const use = window.claude?.use; if (!use) { this.works = false; return; }
    use('db').then((db) => { this.db = db as Db | null; this.works = !!db; told(); if (db && this.lines.length > 1) this.save(); }).catch(() => { this.works = false; told(); });
  }
  start(head: object): void {
    const now = new Date(); this.id = `${now.toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}`;
    this.head = { version: VERSION, at: now.toISOString(), ...head }; this.lines = []; this.size = 0; this.next = 0; this.from = this.saved = performance.now();
  }
  /** Each line starts with seconds since the field came up, then seconds of battle. */
  add(sim: Sim, text: string): void {
    if (this.size > MOST) return;
    const line = `${((performance.now() - this.from) / 1000).toFixed(1)} ${sim.deploy ? '-' : sim.time.toFixed(1)} ${text}`; this.lines.push(line); this.size += line.length;
  }
  /** Call it often: now and then it writes down how everybody is doing, and saves. `work` is milliseconds of our own code in a picture. */
  look(sim: Sim, fps: number, work: number): void {
    if (sim.deploy || sim.winner !== null || sim.time < this.next) return;
    this.next = sim.time + EVERY;
    const one = (u: Unit) => `${called(u)}:${u.men.length}${u.state === 'ok' ? u.order[0] : '!'}${u.foe ? u.foe.id : ''}${u.contact > 0.1 ? '*' : ''}@${u.cx.toFixed(0)},${u.cy.toFixed(0)}~${u.morale.toFixed(0)}`;
    this.add(sim, `= ${sim.count(0)}/${sim.count(1)} fps${fps.toFixed(0)}/${work.toFixed(1)} ${sim.units.filter((u) => u.men.length && u.state !== 'gone').map(one).join(' ')}`);
    if (performance.now() - this.saved > 20_000) this.save();
  }
  save(result = 'unfinished'): void {
    if (result !== 'unfinished') this.head = { ...this.head, result };
    if (!this.db || !this.id) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true; this.again = false; this.saved = performance.now();
    this.db.doc(`battles/${this.id}`).set({ result, ...this.head, log: this.lines.join('\n') })
      .then(() => { this.works = true; }, () => { this.works = false; }).finally(() => { this.busy = false; this.told(); if (this.again) this.save(); });
  }
}
