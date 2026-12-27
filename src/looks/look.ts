// What every look has in common: the camera, and how a man holds himself at any moment.
import { STEP, type Man, type Sim } from '../sim.ts';
import type { Fx } from './fx.ts';
import { STATS, type Kind } from '../units.ts';
import { type Pt, clamp } from '../util.ts';

/** Looking at (x, y) on the ground, `span` metres across the short side of the screen. `tilt` 0 from behind your army .. 1 straight down. */
export type Cam = { x: number; y: number; span: number; tilt: number; };
export interface Look {
  canvas: HTMLCanvasElement;
  resize(w: number, h: number, dpr: number): void;
  /** `part` 0..1: how far we are between the last step of the battle and the next. */
  draw(sim: Sim, fx: Fx, cam: Cam, time: number, part: number): void;
  /** Ground to screen, in CSS pixels, and back. */
  project(x: number, y: number, h: number): [number, number];
  pick(sx: number, sy: number): Pt;
}

/** `level` 0 weapon upright .. 1 lowered. `hit` -1 drawn back .. 0 .. 1 struck. `stride` 0..1. Angles in radians: `lean` forward, `twist` to the left. */
export type Pose = { level: number; hit: number; stride: number; lean: number; twist: number; kneel: number; cheer: number; walk: number };
const N = 4000, held = new Float32Array(N * 4); // eased from one picture to the next
const ease = (i: number, to: number, k: number) => (held[i] += (to - held[i]) * k);

/** What he has in his hands: archers with swords put the bow away when it comes to it. */
export const holds = (m: Man): Kind => (m.u.kind === 'ranger' && m.u.state === 'ok' && (m.u.on > 0 || m.foe) ? 'sword' : m.u.kind);

export function pose(m: Man, sim: Sim, time: number, dt: number, part: number): Pose {
  if (m.sit) return { level: 0, hit: 0, stride: 0, cheer: 0, kneel: 1, walk: 0, lean: 0.12 + 0.03 * Math.sin(time * 1.1 + m.id * 1.7), twist: 0.22 * Math.sin(time * 0.35 + m.id * 2.3) };
  const u = m.u, k = holds(m), s = STATS[u.kind], ago = part * STEP, going = Math.hypot(m.vx, m.vy), stride = Math.min(1, going / (s.speed * 0.8));
  const rout = u.state === 'rout', since = m.blow + ago, hurt = m.hurt + ago, me = m.id * 1.7, free = !m.foe && stride < 0.2;
  // about to shoot: bows drawn, guns up. In between they load
  const aim = !!s.range && !m.foe && !rout && stride < 0.3 && m.ammo > 0 && u.near < s.range + 6 && u.order !== 'move', ready = aim && (m.load < 1.5 || since < 0.35);
  let hit = 0;
  if (since < 0.1) hit = s.range && !m.foe ? since / 0.1 : since / 0.05 - 1;
  else hit = Math.max(0, 1 - (since - 0.1) / (s.range ? 0.45 : 0.3));
  if (since > 0.4 && m.foe && !rout && m.cd < 0.32) hit = -clamp(1 - m.cd / 0.32, 0, 1);
  let level = 0;
  if (rout) level = 0;
  else if (k === 'gun') level = ready ? 1 : aim ? 0.3 + 0.07 * Math.sin(time * 9 + me) : m.foe ? 0.6 : 0;
  else if (k === 'bow' || k === 'ranger') level = ready ? 1 : m.foe ? 0.4 : 0;
  else if (k === 'guard') level = m.foe || u.near < 20 || u.order === 'attack' ? 1 : 0;
  else if (k === 'spear') level = u.on || m.foe || (u.contact > 0.05 && m.slot < u.cols * 2) ? 1 : 0;
  else if (k === 'horse') level = m.foe || m.run > 0.5 ? 1 : 0;
  else level = m.foe || (m.run > 0.6 && u.order === 'attack') ? 1 : 0;
  const wall = k === 'spear' && u.on > 0 && !rout, i = (m.id % N) * 4, q = Math.min(1, dt * 8);
  const cheer = sim.winner === u.side || (u.state === 'ok' && u.rallied && u.since < 1.6) ? 1 : 0;
  ease(i, cheer ? 0 : level, q);
  ease(i + 1, stride * (rout ? 0.42 : 0.13 + 0.16 * m.run) + (wall ? 0.16 : 0) + ((k === 'bow' || k === 'ranger') && ready ? -0.12 : 0) + (k === 'gun' && aim && !ready ? 0.24 : 0), q);
  ease(i + 2, free && !aim ? 0.3 * Math.sin(time * 0.6 + me) * Math.sin(time * 0.23 + me * 3) : 0, q * 0.5);
  ease(i + 3, k === 'gun' && ready && m.slot < u.cols ? 1 : wall && m.slot < u.cols ? 0.55 : 0, q);
  const turnBy = k === 'sword' || k === 'giant' ? -0.55 : k === 'guard' ? -0.7 : k === 'spear' ? 0.3 : k === 'general' ? -0.35 : 0;
  return {
    level: held[i], hit, stride, cheer, kneel: held[i + 3] * (1 - stride), walk: m.walk + going * ago * (s.mounted ? 1.5 : 2.6),
    lean: held[i + 1] + (s.range && !m.foe ? -0.14 * Math.max(0, hit) : 0.22 * hit) - (hurt < 0.3 ? 0.5 * (1 - hurt / 0.3) : 0) + 0.02 * Math.sin(time * 1.9 + me),
    twist: held[i + 2] + turnBy * hit + Math.sin(m.walk) * 0.12 * stride,
  };
}
/** How a man goes down: his knees give, he tips over and settles. */
export const falling = (t: number, seed: number): { down: number; knees: number } => {
  const k = clamp((t - (seed > 0.6 ? 0.22 : 0)) * 2.3, 0, 1);
  return { down: k < 1 ? k * k : 1 - 0.07 * Math.sin(clamp((t - 0.45) * 9, 0, Math.PI)), knees: seed > 0.6 ? clamp(t * 6, 0, 1) * (1 - k * 0.6) : 0 };
};
export const KINDS: Kind[] = ['spear', 'sword', 'bow', 'gun', 'horse', 'general', 'giant', 'guard', 'ranger'];
