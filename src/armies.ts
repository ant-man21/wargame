// Who turns up. Two to one against you, in two waves, and you have the hill.
import type { Muster } from './sim.ts';

export type World = 'sengoku' | 'yokai';
export const YOURS: Muster[] = [
  { kind: 'yari', x: -21, y: -34 }, { kind: 'yari', x: 21, y: -34 }, { kind: 'katana', x: 0, y: -33 },
  { kind: 'teppo', x: 11, y: -46 }, { kind: 'bow', x: -10, y: -46 }, { kind: 'cav', x: 42, y: -48 }, { kind: 'general', x: 0, y: -58 },
];
export const THEIRS: Record<World, Muster[]> = {
  sengoku: [
    { kind: 'yari', x: -30, y: 58 }, { kind: 'katana', x: -9, y: 58 }, { kind: 'yari', x: 11, y: 58 }, { kind: 'yari', x: 32, y: 58 },
    { kind: 'bow', x: -18, y: 70 }, { kind: 'teppo', x: 20, y: 70 }, { kind: 'cav', x: -47, y: 64 },
    { kind: 'katana', x: 20, y: 84, wave: 2 }, { kind: 'yari', x: -20, y: 84, wave: 2 }, { kind: 'katana', x: 0, y: 84, wave: 2 }, { kind: 'cav', x: 46, y: 82, wave: 2 }, { kind: 'general', x: 0, y: 93, wave: 2 },
  ],
  yokai: [
    { kind: 'yari', x: -30, y: 58 }, { kind: 'katana', x: -9, y: 58 }, { kind: 'katana', x: 11, y: 58 }, { kind: 'yari', x: 32, y: 58 },
    { kind: 'bow', x: -18, y: 70 }, { kind: 'bow', x: 20, y: 70 }, { kind: 'cav', x: -47, y: 64 },
    { kind: 'katana', x: -22, y: 84, wave: 2 }, { kind: 'katana', x: 22, y: 84, wave: 2 }, { kind: 'oni', x: 0, y: 84, wave: 2 }, { kind: 'general', x: 0, y: 95, wave: 2 },
  ],
};
/** For the start screen: two lines close enough to fight at once. */
export const SHOW = (world: World): [Muster[], Muster[]] => [
  [...YOURS.map((m) => ({ ...m, y: m.y + 18 })), { kind: 'cav', x: -42, y: -28 }],
  THEIRS[world].filter((m) => m.kind !== 'general').map((m) => ({ ...m, x: m.x, y: m.y - (m.wave === 2 ? 42 : 34), wave: 1 as const })),
];
