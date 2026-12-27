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
  rival: { name: string; learns: Record<Trick, { title: string; text: string; card: string }> };
  /** What a wet or a foggy day does. */
  sky: Record<Exclude<Sky, 'clear'>, { day: string; then: string }>;
};

export const JAPAN: Campaign = {
  name: 'Japan',
  looks: ['print'], // pixel still works: open the page with ?look=pixel
  light: { bow: 'Quick on their feet. They shoot from the trees and slip away', ranger: 'They shoot, and can draw swords. Not so quick to get away', gun: 'Every shot counts, but it takes them long to load', sword: 'Into the side of a column and out again', spear: 'They run fast, and riders don\u2019t like them', guard: 'Hard to kill and slow to leave', horse: 'In and out before anybody turns round. Trees slow them down' },
  unit: { spear: 'Spears', guard: 'Naginata', sword: 'Samurai', bow: 'Archers', ranger: 'Yumi samurai', gun: 'Matchlocks', horse: 'Cavalry', general: 'Captain', giant: 'Oni' },
  skill: { spear: 'Spear wall', guard: 'Push', sword: 'Banzai', bow: 'Fire arrows', ranger: 'Draw swords', gun: 'Fast volley', horse: 'Charge', general: 'Rally', giant: 'Roar' },
  words: { title: 'The road to the castle', story: 'Five battles, then the castle. The men you lose stay lost, so look after them.', end: 'The castle is yours', lost: 'The road ends here',
    start: ['They took it in a night', 'The castle was yours until yesterday. You got out with what you could carry and whoever could walk. It\u2019s a long road back, and they\u2019re standing on all of it.'],
    won: 'You\u2019re standing where you stood before all this, with a different army. Somebody has already started on the roof.', gone: 'There aren\u2019t enough of you left to call it an army. The castle will still be there in spring.' },
  rival: { name: 'Lord Karasu', learns: {
    shot: { title: 'He had the arrows counted', text: 'Lord Karasu sent for his dead, and had somebody count the arrows in them. The carpenters have been up all night: from now on his men carry shields. They only cover the front, and they burn.', card: 'He knows your archers: shields, riders.' },
    horse: { title: 'He walked the field himself', text: 'Lord Karasu followed your hoofprints from one end of the field to the other. His samurai are handing in their swords for something longer, and somebody will stand beside his archers now. There won\u2019t be many swords left to meet yours.', card: 'He knows your riders: spears, escorts.' },
    wall: { title: 'He won\u2019t run at that again', text: '\u201cWe ran at a hedge, and it was spears,\u201d somebody told Lord Karasu. He has sent to the coast for guns. His men will hang back now and let those do the talking. Guns are slow, and nobody likes a horse coming at them.', card: 'He knows your wall: guns, and patience.' },
    blade: { title: 'He asked the front rank', text: 'Nobody from the front rank came back to tell Lord Karasu about your swords, so he asked the second. He\u2019s opened the armoury: long blades, and orders to stand still and let you come. Men who stand still are easy to shoot.', card: 'He knows your swords: naginatas, waiting.' },
  } },
  sky: { rain: { day: 'Rain', then: 'slow guns, short arrows, no fire' }, fog: { day: 'Fog', then: 'nobody sees or shoots far' } },
};
export const LOOKS: Record<LookId, string> = { print: 'Woodblock', pixel: 'Pixel', yokai: 'Yokai', diorama: 'Miniature' };
