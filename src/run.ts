// A run: five battles and then the castle, with one army that carries its losses along. No page and no drawing in here.
import { BATTLES, type Battle, battle, host } from './battles.ts';
import { land } from './land.ts';
import { type PlaceId, place } from './places.ts';
import { type Muster, Sim } from './sim.ts';
import { type Kind, STATS, files } from './units.ts';
import { clamp, rng } from './util.ts';

export type Squad = { kind: Kind; men: number };
export type Run = {
  seed: number;
  /** Battles won. The next one is `road[step]`. */
  step: number; road: Battle['id'][];
  army: Squad[];
  /** How good each kind is, 1 being the usual, and how many arrows and shots they carry, times the usual. */
  grade: Partial<Record<Kind, number>>; quiver: number;
  /** Tonight's offers, until you take one, and what happened on the way here. */
  offers: string[]; news: string;
  /** What you chose, for the notes and the end. */
  took: string[]; killed: number; lost: number;
};
export type Army = Pick<Run, 'army'>;
/** Nine is what a thumb can command, and fewer than this isn't a unit. */
export const MOST = 9, LEAST = 10;
/** In the order you see them. */
export const ORDER: Kind[] = ['spear', 'sword', 'bow', 'gun', 'horse', 'giant', 'general'];

/** How many of them wait at each step, and how good they are. */
export const MIGHT = [420, 520, 610, 700, 790, 880], GRADE = [0.7, 0.75, 0.78, 0.8, 0.82, 0.84];

/** The army everybody starts with: `size` 1 is 500 men. */
export const first = (size: number): Squad[] => ([['spear', 300], ['sword', 36], ['sword', 36], ['bow', 40], ['bow', 40], ['horse', 48]] as const).map(([kind, n]) => ({ kind, men: n * size }));
export function begin(seed: number): Run {
  const r = rng(seed * 313 + 7); r(); r(); r();
  const some = BATTLES.map((b) => b.id).filter((b) => b !== 'meadow' && b !== 'castle').map((id) => [r(), id] as const).sort((a, b) => a[0] - b[0]).map(([, id]) => id).slice(0, 4);
  const run: Run = { seed, step: 0, road: ['meadow', ...some, 'castle'], army: first(1), grade: {}, quiver: 1, offers: [], news: '', took: [], killed: 0, lost: 0 };
  night(run); return run;
}
export const men = (run: Army, k?: Kind) => run.army.reduce((n, s) => n + (!k || s.kind === k ? s.men : 0), 0);
export const next = (run: Run) => battle(run.road[run.step]);
const dice = (run: Run, salt: number) => { const r = rng(run.seed * 977 + run.step * 131 + salt); for (let i = 0; i < 4; i++) r(); return r; };

// ---- your army: how the men are shared out
/** Takes on more of a kind, or loses some: they join the smallest unit, and leave the biggest. */
export function add(run: Run, kind: Kind, n: number): void {
  const us = run.army.filter((s) => s.kind === kind);
  if (n >= 0) { if (us.length) us.reduce((a, b) => (b.men < a.men ? b : a)).men += n; else { if (run.army.length >= MOST) join(run, crowded(run)); run.army.push({ kind, men: n }); } }
  else for (let left = -n; left > 0; ) { const s = run.army.filter((q) => q.kind === kind).sort((a, b) => b.men - a.men)[0]; if (!s) break; const k = Math.min(left, s.men); s.men -= k; left -= k; if (!s.men) run.army.splice(run.army.indexOf(s), 1); }
  tidy(run);
}
const crowded = (run: Run): Kind => ORDER.reduce((a, b) => (run.army.filter((s) => s.kind === b).length > run.army.filter((s) => s.kind === a).length ? b : a));
/** Splits the biggest unit of a kind in two. */
export function split(run: Army, kind: Kind): boolean {
  const s = run.army.filter((q) => q.kind === kind).sort((a, b) => b.men - a.men)[0]; if (!s || run.army.length >= MOST || s.men < LEAST * 2 || kind === 'general') return false;
  const half = Math.floor(s.men / 2); s.men -= half; run.army.splice(run.army.indexOf(s) + 1, 0, { kind, men: half }); return true;
}
/** Puts the two smallest units of a kind together. */
export function join(run: Army, kind: Kind): boolean {
  const us = run.army.filter((q) => q.kind === kind).sort((a, b) => a.men - b.men); if (us.length < 2) return false;
  us[1].men += us[0].men; run.army.splice(run.army.indexOf(us[0]), 1); return true;
}
/** One unit more or fewer of a kind. Equal ones stay equal; once you've made them unequal, the biggest splits or the smallest two join. */
export function divide(run: Army, kind: Kind, by: 1 | -1): boolean {
  const us = run.army.filter((s) => s.kind === kind), n = us.length + by, all = men(run, kind), sizes = us.map((s) => s.men);
  if (n < 1 || kind === 'general' || (by > 0 && (run.army.length >= MOST || all < n * LEAST))) return false;
  if (Math.max(...sizes) - Math.min(...sizes) > 1) return by > 0 ? split(run, kind) : join(run, kind);
  const at = run.army.indexOf(us[0]); run.army = run.army.filter((s) => s.kind !== kind); run.army.splice(at, 0, ...Array.from({ length: n }, (_, i) => ({ kind, men: Math.floor(all / n) + (i < all % n ? 1 : 0) }))); return true;
}
/** Moves the line between unit `i` of a kind and the next: `n` men stay in the first. */
export function shift(run: Army, kind: Kind, i: number, n: number): void {
  const us = run.army.filter((s) => s.kind === kind), a = us[i], b = us[i + 1]; if (!a || !b) return;
  const both = a.men + b.men; a.men = clamp(Math.round(n / 5) * 5, LEAST, both - LEAST); b.men = both - a.men;
}
/** Units too small to stand by themselves join others of their kind, and everybody is in order. */
function tidy(run: Run): void {
  for (const k of ORDER) for (;;) { const us = run.army.filter((s) => s.kind === k).sort((a, b) => a.men - b.men); if (us.length < 2 || us[0].men >= LEAST) break; us[1].men += us[0].men; run.army.splice(run.army.indexOf(us[0]), 1); }
  run.army = run.army.filter((s) => s.men > 0).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** Where they stand when the field comes up: biggest spears in the middle, swords beside them, bows and guns behind, horses last. */
export function stand(army: Squad[], run?: Pick<Run, 'grade' | 'quiver'>): Muster[] {
  const wide = (s: Squad) => { const n = s.men; return s.kind === 'spear' ? Math.max(4, Math.round(Math.sqrt(n * 5))) : s.kind === 'horse' || s.kind === 'general' ? Math.max(3, Math.round(Math.sqrt(n * 2.4))) : files(s.kind, n); };
  const cols = new Map(army.map((s) => [s, Math.min(wide(s), s.men)])), at = new Map<Squad, [number, number]>();
  const depth = (s: Squad) => Math.ceil(s.men / cols.get(s)!) * STATS[s.kind].gap, width = (s: Squad) => cols.get(s)! * STATS[s.kind].gap;
  const row = (list: Squad[], y: number, space: number): number => { // side by side, first in the middle; returns how deep it goes
    if (!list.length) return y;
    const room = 104 - space * (list.length - 1), all = list.reduce((n, s) => n + width(s), 0); if (all > room) for (const s of list) cols.set(s, Math.max(4, Math.floor(cols.get(s)! * (room / all))));
    const line: Squad[] = []; list.forEach((s, i) => (i % 2 ? line.push(s) : line.unshift(s)));
    let x = -(list.reduce((n, s) => n + width(s), 0) + space * (list.length - 1)) / 2, back = 0;
    for (const s of line) { at.set(s, [x + width(s) / 2, y - depth(s) / 2]); x += width(s) + space; back = Math.max(back, depth(s)); }
    return y - back - 4;
  };
  const of = (...k: Kind[]) => army.filter((s) => k.includes(s.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.men - a.men);
  let y = land.line - 6; y = row(of('spear', 'sword', 'giant'), y, 3); y = row(of('bow', 'gun'), y, 4); y = row(of('horse'), y, 14); row(of('general'), y, 4);
  return army.map((s) => ({ kind: s.kind, men: s.men, x: at.get(s)![0], y: Math.max(-82, at.get(s)![1]), cols: cols.get(s), grade: run?.grade[s.kind] ?? 1, quiver: run?.quiver ?? 1 }));
}

// ---- the next battle, and what's left of you after it
/** Makes the map of the next battle and puts both armies on it. `go` counts how often you've tried it. `same`: the map is still there. */
export function field(run: Run, go = 0, same = false): Sim {
  const b = next(run); if (!same) place(b.id, run.seed * 10 + run.step, run.step);
  return new Sim(stand(run.army, run), host(b, MIGHT[run.step], GRADE[run.step]), run.seed + run.step * 7 + go * 101, b.goal());
}
/** Share of the fallen who were only wounded, and how many men a victory brings in. */
const MEND = 0.6, JOIN = 50;
/** Those who ran come back, most of the fallen get up again, others join, and the castle is a battle nearer. */
export function won(run: Run, sim: Sim): void {
  const us = sim.units.filter((u) => u.side === 0);
  run.army = us.map((u) => { const fell = u.total - u.men.length; run.lost += fell - Math.round(fell * MEND); return { kind: u.kind, men: u.men.length + Math.round(fell * MEND) }; });
  const all = men(run); for (const s of run.army) if (s.kind !== 'general') s.men += Math.round((JOIN * s.men) / all);
  run.killed += us.reduce((n, u) => n + u.kills, 0); run.step++; tidy(run); if (run.step < run.road.length) night(run);
}

// ---- camp. One thing happens to you, and you take one of three offers
export type Offer = { id: string; name: string; text: string; kind?: Kind; ok?: (run: Run) => boolean; take: (run: Run) => void };
const better = (run: Run, by: number, ...k: Kind[]) => { for (const q of k) run.grade[q] = (run.grade[q] ?? 1) + by; };
export const OFFERS: Offer[] = [
  { id: 'farmers', name: 'Farmers with spears', text: '80 more spears', kind: 'spear', take: (r) => add(r, 'spear', 80) },
  { id: 'ronin', name: 'Masterless samurai', text: '40 more samurai', kind: 'sword', take: (r) => add(r, 'sword', 40) },
  { id: 'hunters', name: 'Hunters from the hills', text: '45 more archers', kind: 'bow', take: (r) => add(r, 'bow', 45) },
  { id: 'herd', name: 'A herd of horses', text: '50 of your spears ride: 50 more cavalry', kind: 'horse', ok: (r) => men(r, 'spear') >= 110, take: (r) => { add(r, 'spear', -50); add(r, 'horse', 50); } },
  { id: 'guns', name: 'Traders with matchlocks', text: '40 men with guns', kind: 'gun', take: (r) => add(r, 'gun', 40) },
  { id: 'captain', name: 'A captain without an army', text: 'He steadies men near him and calls back those who ran', kind: 'general', ok: (r) => !men(r, 'general') && r.army.length < MOST, take: (r) => add(r, 'general', 14) },
  { id: 'fletcher', name: 'A fletcher', text: 'Archers and guns shoot half as long again', kind: 'bow', ok: (r) => r.quiver < 2 && men(r, 'bow') + men(r, 'gun') > 30, take: (r) => { r.quiver += 0.5; } },
  { id: 'smith', name: 'A swordsmith', text: 'Samurai and cavalry hit much harder', kind: 'sword', ok: (r) => men(r, 'sword') + men(r, 'horse') > 30, take: (r) => better(r, 0.2, 'sword', 'horse') },
  { id: 'spears', name: 'Longer spears', text: 'Your spears are much harder to break', kind: 'spear', ok: (r) => men(r, 'spear') > 60, take: (r) => better(r, 0.16, 'spear') },
  { id: 'drill', name: 'Drill until dark', text: 'Everybody gets a little better', take: (r) => better(r, 0.07, ...ORDER) },
  { id: 'healer', name: 'A healer', text: 'One in six more of every unit is back on his feet', ok: (r) => r.step > 0, take: (r) => { for (const s of r.army) s.men += Math.round(s.men / 6); } },
];
export const offer = (id: string) => OFFERS.find((o) => o.id === id)!;
/** Small things, good and bad, that happen without asking. */
const NEWS: [string, (run: Run) => void, number][] = [
  ['It rained all night. 15 of your spears went home.', (r) => add(r, 'spear', -15), 100],
  ['Fever in the camp. You lost 12 archers.', (r) => add(r, 'bow', -12), 40],
  ['Two of them came in the dark. 8 horses are gone.', (r) => add(r, 'horse', -8), 24],
  ['Word gets round. 25 farmers walked in this morning.', (r) => add(r, 'spear', 25), 0],
  ['Some of their archers changed sides. 15 more bows.', (r) => add(r, 'bow', 15), 0],
  ['A quiet night, and everybody slept.', () => {}, 0],
];
const HIT: Kind[] = ['spear', 'bow', 'horse'];
function night(run: Run): void {
  const r = dice(run, 5); run.news = '';
  if (run.step) { const fits = NEWS.filter(([, , need], i) => i > 2 || men(run, HIT[i]) >= need + 20), [text, happen] = fits[Math.floor(r() * fits.length)]; run.news = text; happen(run); }
  run.offers = OFFERS.filter((o) => !o.ok || o.ok(run)).map((o) => [r(), o.id] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, id]) => id);
}
export function take(run: Run, id: string): void { if (!run.offers.includes(id)) return; offer(id).take(run); run.took.push(id); run.offers = []; }

/** In a few words, for the notes: spear250+50 sword36+36 … */
export const roll = (army: Squad[]) => ORDER.flatMap((k) => { const us = army.filter((s) => s.kind === k); return us.length ? [`${k}${us.map((s) => s.men).join('+')}`] : []; }).join(' ');
/** A battle by itself, outside a run: `size` 1 is 500 men, and `fair` makes them as many as you. */
export function single(id: PlaceId, seed: number, size: number, fair: boolean, army: Squad[], same = false): Sim {
  if (!same) place(id, seed, id === 'castle' ? 5 : seed % 5); const b = battle(id), n = army.reduce((k, s) => k + s.men, 0);
  return new Sim(stand(army), host(b, fair ? n / clamp(b.weight, 0.9, 9) : n * 1.45, fair ? 1 : size > 1 ? 0.78 : 0.84), seed, b.goal());
}
