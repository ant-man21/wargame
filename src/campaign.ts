// A campaign is a place and a time: what everybody is called, and which looks suit it.
// The battle itself (sim.ts, units.ts) only knows roles, so a new campaign changes little there: add one here, give models.ts a cast
// for it, gl.ts or pixel.ts a palette, and battles.ts, places.ts and run.ts their own places, battles and offers.
import type { Kind } from './units.ts';

export type LookId = 'print' | 'pixel' | 'yokai' | 'diorama';
export type Campaign = {
  name: string;
  /** The first is the one it starts in. */
  looks: LookId[];
  unit: Record<Kind, string>;
  skill: Record<Kind, string>;
  words: { title: string; story: string; end: string; lost: string; /** The first scene and the two last ones: a title and a few lines. */ start: [string, string]; won: string; gone: string };
};

export const JAPAN: Campaign = {
  name: 'Japan',
  looks: ['print'], // pixel still works: open the page with ?look=pixel
  unit: { spear: 'Spears', guard: 'Naginata', sword: 'Samurai', bow: 'Archers', ranger: 'Yumi samurai', gun: 'Matchlocks', horse: 'Cavalry', general: 'Captain', giant: 'Oni' },
  skill: { spear: 'Spear wall', guard: 'Push', sword: 'Banzai', bow: 'Fire arrows', ranger: 'Draw swords', gun: 'Fast volley', horse: 'Charge', general: 'Rally', giant: 'Roar' },
  words: { title: 'The road to the castle', story: 'Five battles, then the castle. The men you lose stay lost, so look after them.', end: 'The castle is yours', lost: 'The road ends here',
    start: ['They took it in a night', 'The castle was yours until yesterday. You got out with what you could carry and whoever could walk. It\u2019s a long road back, and they\u2019re standing on all of it.'],
    won: 'You\u2019re standing where you stood before all this, with a different army. Somebody has already started on the roof.', gone: 'There aren\u2019t enough of you left to call it an army. The castle will still be there in spring.' },
};
export const LOOKS: Record<LookId, string> = { print: 'Woodblock', pixel: 'Pixel', yokai: 'Yokai', diorama: 'Miniature' };
