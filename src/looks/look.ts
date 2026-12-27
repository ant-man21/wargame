// What every look has in common.
import type { Man, Sim } from '../sim.ts';
import type { Fx } from './fx.ts';
import { STATS, type Kind } from '../units.ts';

/** Looking at (x, y) on the ground, `span` metres across the short side of the screen. */
export type Cam = { x: number; y: number; span: number };
export interface Look {
  canvas: HTMLCanvasElement;
  resize(w: number, h: number, dpr: number): void;
  draw(sim: Sim, fx: Fx, cam: Cam, time: number): void;
  /** Ground to screen, in CSS pixels. */
  project(x: number, y: number, h: number): [number, number];
}

const level = new Float32Array(4000);
/** How a man holds his weapon: `level` 0 upright .. 1 lowered, `hit` 0..1 through a blow. */
export function pose(m: Man, dt: number): { level: number; hit: number; stride: number } {
  const u = m.u, k = u.kind, s = STATS[k], going = Math.hypot(m.vx, m.vy);
  let want = 0;
  if (u.state === 'rout') want = 0;
  else if (k === 'teppo') want = going < 1.2 && m.ammo > 0 && (u.order === 'attack' || m.load < 7) ? 1 : 0;
  else if (k === 'yari') want = u.on || m.foe || (u.contact > 0.05 && m.slot < u.cols * 2) ? 1 : 0;
  else if (k === 'cav') want = m.foe || m.run > 0.5 ? 1 : 0;
  else want = m.foe ? 1 : 0;
  const i = m.id % 4000;
  level[i] += (want - level[i]) * Math.min(1, dt * 7);
  return { level: level[i], hit: m.blow < 0.1 ? m.blow / 0.1 : Math.max(0, 1 - (m.blow - 0.1) / (s.range ? 0.5 : 0.32)), stride: Math.min(1, going / (s.speed * 0.8)) };
}
export const KINDS: Kind[] = ['yari', 'katana', 'bow', 'teppo', 'cav', 'general', 'oni'];
