// Who turns up. You have the hill; they have more of everything and come in two waves.
import type { Muster } from './sim.ts';
import { STATS } from './units.ts';

/** Your army grows by bigger units, not by more of them: nine is what a thumb can command. */
export const YOURS: Muster[] = [ // 500 men
  { kind: 'spear', x: -23, y: -34 }, { kind: 'spear', x: 0, y: -31 }, { kind: 'spear', x: 23, y: -34 },
  { kind: 'gun', x: 13, y: -45 }, { kind: 'bow', x: -13, y: -45 }, { kind: 'sword', x: 0, y: -57 },
  { kind: 'horse', x: -45, y: -46 }, { kind: 'horse', x: 45, y: -46 }, { kind: 'general', x: 0, y: -69 },
];
export const THEIRS: Muster[] = [
  { kind: 'spear', x: -36, y: 54 }, { kind: 'sword', x: -12, y: 54 }, { kind: 'spear', x: 12, y: 54 }, { kind: 'spear', x: 36, y: 54 },
  { kind: 'bow', x: -20, y: 68 }, { kind: 'gun', x: 20, y: 68 }, { kind: 'horse', x: -50, y: 62 },
  { kind: 'spear', x: -24, y: 82, wave: 2 }, { kind: 'sword', x: 0, y: 82, wave: 2 }, { kind: 'spear', x: 24, y: 82, wave: 2 }, { kind: 'horse', x: 50, y: 78, wave: 2 }, { kind: 'general', x: 0, y: 92, wave: 2 },
];
/** A fair fight: the same army as yours, all at once. */
export const MATCH: Muster[] = [
  { kind: 'spear', x: -23, y: 56 }, { kind: 'spear', x: 0, y: 54 }, { kind: 'spear', x: 23, y: 56 }, { kind: 'gun', x: 13, y: 68 }, { kind: 'bow', x: -13, y: 68 }, { kind: 'sword', x: 0, y: 80 },
  { kind: 'horse', x: -45, y: 64 }, { kind: 'horse', x: 45, y: 64 }, { kind: 'general', x: 0, y: 92 },
];
/** Their men are a levy: many, not good. */
for (const m of THEIRS) m.grade = m.kind === 'general' ? 1 : m.wave === 2 ? 0.86 : 0.78;
/** The same army with `k` times the men in every unit. Being outnumbered bites harder in a big battle, so a big levy is a little worse. */
export const swell = (list: Muster[], k: number): Muster[] => list.map((m) => ({ ...m, men: Math.round((m.men ?? STATS[m.kind].men) * k), grade: m.grade && m.grade * (k > 1 ? 0.92 : 1) }));
export const heads = (list: Muster[]) => list.reduce((n, m) => n + (m.men ?? STATS[m.kind].men), 0);
