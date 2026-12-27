// Every battle you can meet on the road: where it's fought, who's there, and what wins it.
// To add one: a recipe for its map in places.ts, and an entry here. The run picks it up by itself.
import { land } from './land.ts';
import type { PlaceId } from './places.ts';
import type { Goal, Muster } from './sim.ts';
import type { Kind } from './units.ts';

/** `share` of all their men. The rest is where, when and how, as in Muster. */
type Part = { kind: Kind; share: number; x: number; y: number } & Partial<Pick<Muster, 'wave' | 'at' | 'post' | 'f' | 'grade' | 'cols'>>;
export type Way = 'open' | 'attack' | 'defend' | 'ambush';
export type Battle = {
  id: PlaceId; name: string;
  /** What kind of day it'll be, for the map of the road. */
  way: Way;
  /** What you're told before it, and what to do. Short: it's read on a phone. */
  brief: string; task: string;
  /** Their strength against the usual for that point on the road: fewer if they have the better ground. */
  weight: number;
  goal: () => Goal; foes: () => Part[];
  /** They have to march there, so you can wait for them on the road the evening before: what your scouts say. */
  march?: string;
  /** Said when somebody turns up in the middle of it. */
  news?: string;
};
const E = Math.PI, W = 0, S = -Math.PI / 2;

export const BATTLES: Battle[] = [
  { id: 'meadow', name: 'The meadow', way: 'open', brief: 'Open ground and a brook between you. A plain fight.', task: 'Beat them all', weight: 1, goal: () => ({ kind: 'rout' }), foes: () => [
    { kind: 'spear', share: 0.2, x: -24, y: 55 }, { kind: 'spear', share: 0.2, x: 2, y: 53 }, { kind: 'sword', share: 0.16, x: 27, y: 56 }, { kind: 'bow', share: 0.15, x: -12, y: 68 }, { kind: 'gun', share: 0.11, x: 14, y: 68 }, { kind: 'horse', share: 0.09, x: -47, y: 62 }, { kind: 'horse', share: 0.09, x: 47, y: 62 }] },
  { id: 'bridges', name: 'Two bridges', way: 'defend', brief: 'The river is too deep to wade. They have to cross to you.', task: 'Hold the bridges and beat them', march: 'They\u2019ll take the forest road to the river this evening.', weight: 0.86, goal: () => ({ kind: 'rout' }), foes: () => { const [a, b] = land.gaps; return [
    { kind: 'spear', share: 0.17, x: a.x, y: 50 }, { kind: 'spear', share: 0.15, x: b.x, y: 50 }, { kind: 'sword', share: 0.13, x: (a.x + b.x) / 2, y: 58 }, { kind: 'bow', share: 0.15, x: -16, y: 68 }, { kind: 'gun', share: 0.1, x: 16, y: 68 }, { kind: 'sword', share: 0.13, x: a.x, y: 80, wave: 2 }, { kind: 'spear', share: 0.1, x: b.x, y: 80, wave: 2 }, { kind: 'horse', share: 0.07, x: 0, y: 84, wave: 2 }]; } },
  { id: 'hill', name: 'Hold the hill', way: 'defend', brief: 'More of them than you, in two waves. You have the high ground.', task: 'Hold the hill and beat them', march: 'They\u2019ll come through the woods below the hill at sundown.', weight: 0.98, goal: () => ({ kind: 'rout' }), foes: () => [
    { kind: 'spear', share: 0.12, x: -36, y: 54 }, { kind: 'sword', share: 0.11, x: -12, y: 54 }, { kind: 'spear', share: 0.12, x: 12, y: 54 }, { kind: 'spear', share: 0.12, x: 36, y: 54 }, { kind: 'bow', share: 0.12, x: -20, y: 68 }, { kind: 'gun', share: 0.09, x: 20, y: 68 }, { kind: 'horse', share: 0.05, x: -50, y: 62 },
    { kind: 'spear', share: 0.12, x: -14, y: 82, wave: 2 }, { kind: 'sword', share: 0.1, x: 14, y: 82, wave: 2 }, { kind: 'horse', share: 0.05, x: 50, y: 78, wave: 2 }] },
  { id: 'forest', name: 'The forest road', way: 'ambush', brief: 'It\u2019s too quiet. Somebody is in those trees.', task: 'Beat them, wherever they come from', weight: 0.78, news: 'More of them, out of the trees!', goal: () => ({ kind: 'rout' }), foes: () => [
    { kind: 'spear', share: 0.2, x: 0, y: 50 }, { kind: 'bow', share: 0.13, x: -10, y: 64 }, { kind: 'sword', share: 0.11, x: 14, y: 62 }, { kind: 'sword', share: 0.15, x: -58, y: -12, at: 20, f: W }, { kind: 'spear', share: 0.17, x: 58, y: -28, at: 34, f: E }, { kind: 'gun', share: 0.1, x: 54, y: 24, at: 48, f: E }, { kind: 'horse', share: 0.14, x: -54, y: 40, at: 66, f: W }] },
  { id: 'village', name: 'The village', way: 'attack', brief: 'They hold the houses past the wet fields, and help is on its way to them.', task: 'Take the village', march: 'They\u2019re still on their way there. The road goes through a wood.', weight: 0.8, news: 'Their help has come!', goal: () => ({ kind: 'take', x: land.road.at, y: 50, r: 14, secs: 12 }), foes: () => { const x = land.road.at; return [
    { kind: 'spear', share: 0.22, x, y: 34, post: true }, { kind: 'bow', share: 0.15, x: x - 7, y: 48, post: true }, { kind: 'gun', share: 0.1, x: x + 10, y: 46, post: true }, { kind: 'sword', share: 0.16, x, y: 60, post: true }, { kind: 'spear', share: 0.13, x: x + 32, y: 44, post: true }, { kind: 'horse', share: 0.1, x: -34, y: 92, at: 95, f: S }, { kind: 'sword', share: 0.14, x: 18, y: 94, at: 110, f: S }]; } },
  { id: 'raid', name: 'The night raid', way: 'ambush', brief: 'Sundown, and they\u2019re at your camp from all sides. Morning is a long way off.', task: 'Last until dawn', weight: 1.15, news: 'More of them!', goal: () => ({ kind: 'hold', secs: 150 }), foes: () => [
    { kind: 'spear', share: 0.13, x: -14, y: 50 }, { kind: 'sword', share: 0.12, x: 14, y: 50 }, { kind: 'horse', share: 0.08, x: -57, y: -30, at: 16, f: W }, { kind: 'bow', share: 0.1, x: 0, y: 60, at: 22, f: S }, { kind: 'sword', share: 0.12, x: 57, y: -52, at: 40, f: E }, { kind: 'spear', share: 0.13, x: -57, y: -10, at: 62, f: W }, { kind: 'horse', share: 0.08, x: 57, y: 10, at: 80, f: E }, { kind: 'sword', share: 0.12, x: 0, y: 62, at: 98, f: S }, { kind: 'spear', share: 0.12, x: 30, y: 60, at: 118, f: S }] },
  { id: 'pass', name: 'The high pass', way: 'attack', brief: 'The only way through, and their guns are at the top of it.', task: 'Drive them off the pass', weight: 0.66, goal: () => ({ kind: 'rout' }), foes: () => [
    { kind: 'gun', share: 0.13, x: -11, y: 42, post: true }, { kind: 'gun', share: 0.13, x: 12, y: 42, post: true }, { kind: 'spear', share: 0.22, x: 0, y: 34, post: true, cols: 24 }, { kind: 'sword', share: 0.16, x: -26, y: 50, post: true }, { kind: 'bow', share: 0.16, x: 0, y: 56, post: true }, { kind: 'spear', share: 0.2, x: 26, y: 50, post: true }] },
  { id: 'stockade', name: 'The stockade', way: 'attack', brief: 'Logs across the road. Break the gate down, or go round to where they ran out of logs.', task: 'Take their yard', weight: 0.61, goal: () => ({ kind: 'take', x: 0, y: 50, r: 13, secs: 10 }), foes: () => { const [g, b] = land.gaps; return [
    { kind: 'spear', share: 0.2, x: g.x, y: 34, post: true }, { kind: 'guard', share: 0.16, x: b.x, y: 34, post: true }, { kind: 'bow', share: 0.2, x: g.x - Math.sign(b.x) * 18, y: 29, post: true, cols: 20 }, { kind: 'sword', share: 0.18, x: 0, y: 54, post: true }, { kind: 'gun', share: 0.12, x: g.x + Math.sign(b.x) * 14, y: 28, post: true, cols: 16 }, { kind: 'horse', share: 0.14, x: -Math.sign(b.x) * 36, y: 56, post: true }]; } },
  { id: 'fort', name: 'Behind the wall', way: 'defend', brief: 'This time the logs are yours. They want the yard, and there\u2019s a hole in the wall.', task: 'Keep them out of the yard', march: 'They\u2019ll come up the forest road this evening.', weight: 0.95, news: 'More of them!', goal: () => ({ kind: 'keep', x: 0, y: -46, r: 13, secs: 165, lose: 12 }), foes: () => { const [g, b] = land.gaps; return [
    { kind: 'spear', share: 0.16, x: g.x, y: 40 }, { kind: 'sword', share: 0.14, x: b.x, y: 44 }, { kind: 'bow', share: 0.12, x: -14, y: 54 }, { kind: 'gun', share: 0.08, x: 16, y: 54 }, { kind: 'guard', share: 0.14, x: g.x, y: 62, at: 40, f: S }, { kind: 'sword', share: 0.12, x: b.x, y: 66, at: 62, f: S }, { kind: 'horse', share: 0.1, x: b.x * 0.8, y: 72, at: 84, f: S }, { kind: 'spear', share: 0.14, x: 0, y: 66, at: 108, f: S }]; } },
  { id: 'shrine', name: 'The old shrine', way: 'defend', brief: 'Half a village is hiding in there. The other side wants it burned.', task: 'Keep them off the steps', march: 'There\u2019s one road to the shrine, and it runs through the woods.', weight: 0.86, news: 'More of them!', goal: () => ({ kind: 'keep', x: 0, y: -40, r: 13, secs: 150, lose: 10 }), foes: () => [
    { kind: 'sword', share: 0.15, x: -20, y: 46 }, { kind: 'spear', share: 0.16, x: 12, y: 46 }, { kind: 'bow', share: 0.12, x: 0, y: 58 }, { kind: 'horse', share: 0.1, x: 57, y: -30, at: 30, f: E }, { kind: 'sword', share: 0.13, x: -57, y: -34, at: 48, f: W }, { kind: 'ranger', share: 0.12, x: 30, y: 60, at: 70, f: S }, { kind: 'guard', share: 0.12, x: -20, y: 60, at: 88, f: S }, { kind: 'sword', share: 0.1, x: 57, y: -46, at: 108, f: E }] },
  { id: 'column', name: 'Their general', way: 'attack', brief: 'He\u2019s on the road with his baggage and only half his men. Get to him before the rest do.', task: 'Bring down their general', march: 'His baggage is slow. They\u2019ll still be in the woods at sundown.', weight: 0.95, news: 'The rest of them are here!', goal: () => ({ kind: 'head' }), foes: () => { const at = (y: number) => land.road.at + land.road.a * Math.sin(y / land.road.p + land.road.q); return [
    { kind: 'general', share: 0.03, x: at(48), y: 48, post: true }, { kind: 'guard', share: 0.16, x: at(36), y: 36, post: true }, { kind: 'spear', share: 0.15, x: at(20) - 14, y: 22, post: true }, { kind: 'bow', share: 0.12, x: at(30) + 18, y: 32, post: true }, { kind: 'sword', share: 0.12, x: at(48) - 22, y: 48, post: true }, { kind: 'horse', share: 0.1, x: -57, y: 24, at: 55, f: W }, { kind: 'sword', share: 0.16, x: 0, y: 92, at: 75, f: S }, { kind: 'spear', share: 0.16, x: 57, y: 30, at: 95, f: E }]; } },
  { id: 'castle', name: 'The castle', way: 'attack', brief: 'Here it is. The gate is shut, but the wall has a hole in it. Both are watched.', task: 'Take the courtyard', march: 'He\u2019s calling everybody in. They\u2019ll pass through the woods at sundown.', weight: 0.54, news: 'More of them, from the keep!', goal: () => ({ kind: 'take', x: 0, y: 70, r: 15, secs: 12 }), foes: () => { const [g, b] = land.gaps, s = Math.sign(b.x); return [
    { kind: 'spear', share: 0.15, x: g.x, y: 52, post: true }, { kind: 'spear', share: 0.15, x: b.x, y: 50, post: true }, { kind: 'bow', share: 0.13, x: g.x + s * 17, y: 45, post: true, cols: 22 }, { kind: 'gun', share: 0.1, x: g.x - s * 17, y: 43, post: true, cols: 20 }, { kind: 'sword', share: 0.13, x: -9, y: 72, post: true }, { kind: 'sword', share: 0.1, x: 12, y: 74, post: true }, { kind: 'general', share: 0.02, x: 0, y: 86, post: true }, { kind: 'horse', share: 0.07, x: -s * 40, y: 68, post: true }, { kind: 'sword', share: 0.08, x: -20, y: 92, at: 75, f: S }, { kind: 'guard', share: 0.07, x: 20, y: 92, at: 105, f: S }]; } },
];
export const battle = (id: PlaceId) => BATTLES.find((b) => b.id === id)!;
/** `men` of them, as this battle has them. Lay the land first: some stand by its bridges and gates. */
export function host(b: Battle, men: number, grade: number): Muster[] {
  return b.foes().map(({ share, ...p }) => ({ ...p, men: Math.max(p.kind === 'general' ? 8 : 6, Math.round(men * b.weight * share)), grade: p.kind === 'general' ? 1 : grade * (p.grade ?? 1) }));
}
