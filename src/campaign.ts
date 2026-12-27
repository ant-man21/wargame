// A campaign is a place and a time: what everybody is called, who fights in it, and which looks suit it.
// The battle itself (sim.ts, units.ts) only knows roles, so a new campaign changes nothing there:
// add one here, give models.ts a cast for it, and give gl.ts or pixel.ts a palette.
import type { Kind } from './units.ts';
import type { Muster } from './sim.ts';
import { MATCH, THEIRS, YOURS } from './armies.ts';

export type LookId = 'print' | 'pixel' | 'yokai' | 'diorama';
export type Campaign = {
  name: string;
  /** The first is the one it starts in. */
  looks: LookId[];
  unit: Record<Kind, string>;
  skill: Record<Kind, string>;
  /** `match` is a fair fight, `them` is what the game is about. */
  you: Muster[]; match: Muster[]; them: Muster[];
  words: { title: string; story: string; fair: string; won: string; lost: string };
};

export const JAPAN: Campaign = {
  name: 'Japan',
  looks: ['print'], // pixel still works: open the page with ?look=pixel
  unit: { spear: 'Spears', sword: 'Samurai', bow: 'Archers', gun: 'Matchlocks', horse: 'Cavalry', general: 'General', giant: 'Oni' },
  skill: { spear: 'Spear wall', sword: 'Banzai', bow: 'Fire arrows', gun: 'Fast volley', horse: 'Charge', general: 'Rally', giant: 'Roar' },
  you: YOURS, match: MATCH, them: THEIRS,
  words: { title: 'Hold the hill', story: 'They come in two waves and there are more of them. You have the high ground.', fair: 'Two equal armies, and you have the high ground. Spears that stand still make a wall.', won: 'The hill is yours', lost: 'The hill is lost' },
};
export const LOOKS: Record<LookId, string> = { print: 'Woodblock', pixel: 'Pixel', yokai: 'Yokai', diorama: 'Miniature' };
