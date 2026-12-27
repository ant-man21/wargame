// A campaign is a place and a time: what everybody is called, and which looks suit it.
// The battle itself (sim.ts, units.ts) only knows roles, so a new campaign changes little there: add one here, give models.ts a cast
// for it, gl.ts or pixel.ts a palette, and battles.ts, places.ts and run.ts their own places, battles and offers.
import type { Sky } from './land.ts';
import type { Kind, Trick } from './units.ts';

export type LookId = 'print' | 'pixel' | 'yokai' | 'diorama';
export type Campaign = {
  name: string;
  /** The first is the one it starts in. */
  looks: LookId[];
  unit: Record<Kind, string>;
  /** What each kind is like when 50 of them wait beside a road at night. */
  light: Partial<Record<Kind, string>>;
  skill: Record<Kind, string>;
  words: { title: string; story: string; end: string; lost: string; /** The first scene and the two last ones: a title and a few lines. */ start: [string, string]; won: string; gone: string };
  /** Who's at the castle, and what he does about each of your tricks: a scene when he finds out, and one line on the road for as long as he remembers. */
  rival: { /** Short, for cards and numbers. */ name: string; learns: Record<Trick, { title: string; text: string; /** 'He is ready for your …' */ your: string; /** 'He brings …' */ brings: string[] }> };
  /** What a wet or a foggy day does. */
  sky: Record<Exclude<Sky, 'clear'>, { day: string; then: string }>;
};

export const JAPAN: Campaign = {
  name: 'Japan',
  looks: ['print'], // pixel still works: open the page with ?look=pixel
  light: { bow: 'Fast. They shoot and escape easily', ranger: 'Good shots, but slower', gun: 'Strong shots, but slow to reload', sword: 'Strong, but slower to escape', spear: 'Fast, and strong against cavalry', guard: 'Hard to kill, but slow', horse: 'Very fast, but not between trees' },
  unit: { spear: 'Spears', guard: 'Naginata', sword: 'Samurai', bow: 'Archers', ranger: 'Yumi samurai', gun: 'Matchlocks', horse: 'Cavalry', general: 'Captain', giant: 'Oni' },
  skill: { spear: 'Spear wall', guard: 'Push', sword: 'Banzai', bow: 'Fire arrows', ranger: 'Draw swords', gun: 'Fast volley', horse: 'Charge', general: 'Rally', giant: 'Roar' },
  // The one story everything hangs on: Karasu was your father's general and your teacher. He killed your father and took the castle.
  // Your father's friends in the valley give you an army, and you fight your way back up the valley to take it from him.
  words: { title: 'The road to the castle', story: 'Lord Karasu has killed your father and taken your castle. Win five battles, then take it back.', end: 'The castle is yours', lost: 'Your army is defeated',
    start: ['The fall of Hoshino Castle', 'Lord Karasu was your father\u2019s best general, and he taught you how to fight. Tonight he betrayed your family. He killed your father and took Hoshino Castle. You escaped with a few loyal soldiers.'],
    won: 'Lord Karasu is defeated, and your family\u2019s flag flies over Hoshino Castle again.', gone: 'Lord Karasu still rules the valley. But you are alive, and as long as you live, the war for Hoshino Castle isn\u2019t over.' },
  rival: { name: 'Karasu', learns: {
    shot: { title: 'Shields against arrows', text: 'Lord Karasu has seen that your archers win your battles. From now on his soldiers carry wooden shields, and more of his cavalry will hunt your archers. The shields only protect the front, and fire arrows burn them.', your: 'archers', brings: ['shields', 'more cavalry'] },
    horse: { title: 'Spears against cavalry', text: 'Lord Karasu has seen that your cavalry wins your battles. From now on more of his soldiers carry spears, and some of them will protect his archers. That leaves him with fewer swords, so your infantry will have an easier fight.', your: 'cavalry', brings: ['more spears'] },
    wall: { title: 'Guns against your line', text: 'Lord Karasu has seen that his men can\u2019t break your front line. From now on he brings more guns, and his infantry will try to go around you. Guns reload slowly, so your cavalry can reach them between shots.', your: 'front line', brings: ['more guns'] },
    blade: { title: 'Naginatas against swords', text: 'Lord Karasu has seen that your swords win your battles. From now on more of his soldiers carry naginatas, and they will stand still and wait for your attack. Soldiers who stand still are easy targets for archers.', your: 'swords', brings: ['more naginatas'] },
  } },
  sky: { rain: { day: 'Rain', then: 'slow guns, weaker bows, no fire arrows' }, fog: { day: 'Fog', then: 'nobody can see or shoot far' } },
};
export const LOOKS: Record<LookId, string> = { print: 'Woodblock', pixel: 'Pixel', yokai: 'Yokai', diorama: 'Miniature' };
