// A run: five battles and then the castle, with one army that carries its losses along. No page and no drawing in here.
import { BATTLES, battle, host } from './battles.ts';
import type { Knows } from './captain.ts';
import { type Sky, land } from './land.ts';
import { type PlaceId, place } from './places.ts';
import { DUSK, LIGHT, column } from './raid.ts';
import { type Muster, Sim } from './sim.ts';
import { story, tale } from './stories.ts';
import { type Kind, STATS, type Trick, files } from './units.ts';
import { clamp, rng } from './util.ts';

export type Squad = { kind: Kind; men: number };
/** A place on the road ahead: what's fought there and what winning it brings. `hard`: more of them, and more for you. */
export type Stop = { id: PlaceId; prize: string; hard: boolean };
export type Raid = { step: number; id: PlaceId; cut: number[]; lost: number };
export type Run = {
  seed: number;
  /** Battles won. The next one is in `rows[step]`. */
  step: number;
  /** The road, one row for each battle, and which place you chose in each so far. */
  rows: Stop[][]; path: number[];
  army: Squad[];
  /** How good each kind is, 1 being the usual, and how many arrows and shots they carry, times the usual. */
  grade: Partial<Record<Kind, number>>; quiver: number;
  /** Tonight's offers, until you take one, and what happened on the way here. */
  offers: string[]; news: string;
  /** The story that's waiting for you, those you've had, and what people will remember about you (stories.ts). */
  story: string | null; seen: string[]; marks: string[];
  /** How many of them there'll be next time, times the usual. */
  edge: number;
  /** All the men he has in the valley. Whoever you kill is gone; whoever gets away is waiting at the castle. */
  host: number;
  /** Nights since you set out, and the weather tomorrow. */
  day: number; sky: Sky;
  /** Your wounded, who can't fight yet. */
  hurt: Partial<Record<Kind, number>>;
  /** What he's learned about how you win: the share of your kills by each trick, the last battles counting most. */
  mind: Partial<Record<Trick, number>>;
  /** What he's just found out, until you've heard about it. */
  word: Trick | '';
  /** The skirmish before this battle, if there was one: where he was going, how many fell of each of his units, and how many of yours. */
  raid: Raid | null;
  /** What you chose, for the notes and the end. */
  took: string[]; killed: number; lost: number;
};
export type Army = Pick<Run, 'army'>;
/** Nine is what a thumb can command, and fewer than this isn't a unit. */
export const MOST = 9, LEAST = 10;
/** In the order you see them. */
export const ORDER: Kind[] = ['spear', 'guard', 'sword', 'bow', 'ranger', 'gun', 'horse', 'giant', 'general'];

/** How many of them wait at each step, and how good they are. */
export const MIGHT = [380, 425, 470, 515, 565, 775], GRADE = [0.7, 0.75, 0.78, 0.8, 0.82, 0.84];
/** All he has when you set out, how many more he raises for every day you give him, and the share of what's left that stands at the castle. */
export const HOST = 2400, RAISE = 60, HOME = 0.6; // some stories and offers say how many he gets in a day: change it there too
/** How many you'd find at the castle if you got there today. */
export const garrison = (run: Pick<Run, 'host'>): number => Math.round(clamp(run.host * HOME, 260, 900));

/** Four ways to win, and the army for each. The better the men, the fewer you get. */
export type Style = { id: string; name: string; text: string; army: [Kind, number][] };
export const ARMIES: Style[] = [
  { id: 'anvil', name: 'Hammer and anvil', text: 'Hold the enemy with your spears, then attack from behind with the others.', army: [['spear', 300], ['sword', 36], ['sword', 36], ['bow', 40], ['bow', 40], ['horse', 48]] },
  { id: 'rush', name: 'Sword rush', text: 'Many samurai. Attack fast, before the enemy is ready.', army: [['sword', 75], ['sword', 75], ['sword', 75], ['spear', 60], ['horse', 35], ['horse', 35]] },
  { id: 'rain', name: 'Arrows, then swords', text: 'Yumi samurai shoot first, then draw their swords.', army: [['guard', 70], ['ranger', 66], ['ranger', 66], ['ranger', 66], ['sword', 50]] },
  { id: 'wall', name: 'The moving wall', text: 'Naginatas in heavy armour. They keep their line even while they walk.', army: [['guard', 80], ['guard', 80], ['guard', 80], ['bow', 45], ['bow', 45], ['horse', 30]] },
];
/** The army you set out with: `size` 1 is 500 spears and the rest, or as many as they're worth. */
export const first = (size: number, style = 'anvil'): Squad[] => (ARMIES.find((s) => s.id === style) ?? ARMIES[0]).army.map(([kind, n]) => ({ kind, men: n * size }));
const LAST = 5;
/** The road splits in two or three, comes together again, and splits again. Every battle is on it once. */
function lay(seed: number): Stop[][] {
  const r = rng(seed * 313 + 7); r(); r(); r(); const shuffle = <T,>(a: T[]) => a.map((v) => [r(), v] as const).sort((p, q) => p[0] - q[0]).map(([, v]) => v);
  const sizes = shuffle([2, 3, 3, 2]), all = BATTLES.map((b) => b.id).filter((b) => b !== 'meadow' && b !== 'castle'), prizes = Object.keys(PRIZES);
  let order: PlaceId[] = [], same = 9; // no row with only one kind of day in it, if it can be helped
  for (let k = 0; k < 30 && same; k++) { const o = shuffle(all); let i = 0; const bad = sizes.filter((n) => { const row = o.slice(i, i + n); i += n; return new Set(row.map((id) => battle(id).way)).size < n; }).length; if (bad < same) { same = bad; order = o; } }
  const rows: Stop[][] = [[{ id: 'meadow', prize: 'spears', hard: false }]]; let i = 0;
  for (const n of sizes) { const gifts = shuffle(prizes), hard = Math.floor(r() * n * 1.4); const ids = order.slice(i, i + n), mid = n === 3 && (ids[1] === 'bridges' || ids[1] === 'pass') ? 1 : 0; if (mid) ids.unshift(...ids.splice(1, 1)); // a river or a mountain belongs at the side of the valley
    if (n === 3 && (ids[1] === 'bridges' || ids[1] === 'pass')) ids.push(...ids.splice(1, 1));
    rows.push(ids.map((id, k) => ({ id, prize: gifts[k], hard: k === hard }))); i += n; }
  rows.push([{ id: 'castle', prize: '', hard: false }]);
  return rows;
}
export function begin(seed: number, style = 'anvil'): Run {
  const run: Run = { seed, step: 0, rows: lay(seed), path: [], army: first(1, style), grade: {}, quiver: 1, offers: [], news: '', story: null, seen: [], marks: [], edge: 1, took: [style], killed: 0, lost: 0, host: HOST, day: 0, sky: 'clear', hurt: {}, mind: {}, word: '', raid: null };
  night(run); return run;
}
/** A run as it was kept on the phone. One from an older version gets the road it never had; null if it's nothing of ours. */
export function mend(old: unknown): Run | null {
  const r = old as Run | null; if (!r || !Array.isArray(r.army) || !r.army.length || !(r.step >= 0 && r.step <= LAST) || !Number.isFinite(r.seed)) return null;
  const run: Run = { ...begin(r.seed), ...r, host: r.host ?? Math.max(500, HOST - (r.killed || 0)) }; if (!Array.isArray(r.rows)) { run.rows = lay(r.seed); run.path = run.rows.slice(0, r.step).map(() => 0); }
  return run.rows.every((row) => row.every((s) => battle(s.id))) && run.army.every((s) => STATS[s.kind]) ? run : null;
}
/** Where you can go from here. */
export const ways = (run: Run): number[] => run.rows[run.step].map((_, i) => i);
export const choose = (run: Run, i: number): void => { if (ways(run).includes(i)) run.path = [...run.path.slice(0, run.step), i]; };
export const stop = (run: Run): Stop => run.rows[run.step][run.path[run.step] ?? ways(run)[0]];
export const men = (run: Army, k?: Kind) => run.army.reduce((n, s) => n + (!k || s.kind === k ? s.men : 0), 0);
export const next = (run: Run) => battle(stop(run).id);
/** What you're told before it. If Captain Sakuma went back to open the gate, it's open. */
export const brief = (run: Run): string => (stop(run).id === 'castle' && run.marks.includes('gate') ? 'Captain Sakuma has kept his word: the gate is open. Karasu\u2019s men are waiting behind it.' : next(run).brief);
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
export function stand(army: Squad[], run?: Pick<Run, 'grade' | 'quiver' | 'marks'>): Muster[] {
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
  let y = land.line - 6; y = row(of('spear', 'guard', 'sword', 'giant'), y, 3); y = row(of('bow', 'ranger', 'gun'), y, 4); y = row(of('horse'), y, 14); row(of('general'), y, 4);
  return army.map((s) => ({ kind: s.kind, men: s.men, x: at.get(s)![0], y: Math.max(-82, at.get(s)![1]), cols: cols.get(s), grade: run?.grade[s.kind] ?? 1, quiver: run?.quiver ?? 1, boards: s.kind === 'spear' && !!run?.marks.includes('boards') }));
}

// ---- the next battle, and what's left of you after it
/** How many of them there are, times the usual for this far along. What you did on the way counts here. */
export const odds = (run: Run, s = stop(run)): number => run.edge * (s.hard ? 1.16 : 1) * (s.id === 'castle' ? (run.marks.includes('stone') ? 0.88 : 1) : 1);
/** Makes the map of the next battle and puts both armies on it. `go` counts how often you've tried it. `same`: the map is still there. */
export function field(run: Run, go = 0, same = false): Sim {
  const b = next(run); if (!same) place(b.id, run.seed * 10 + run.step, run.step); land.sky = run.sky;
  if (b.id === 'castle' && run.marks.includes('gate')) for (const g of land.gaps) g.hp = 0; // Captain Sakuma kept his word
  return new Sim(stand(run.army, run), theirs(run, b), run.seed + run.step * 7 + go * 101, b.goal());
}
/** Who you'd meet there: armed for you, and without those you've already picked off on the road. */
function theirs(run: Run, b = next(run)): Muster[] {
  const cut = picked(run)?.cut ?? [], all = run.host + cut.reduce((a, n) => a + n, 0); // the dead count once: they're missing here, not from his whole army as well
  const list = b.id === 'castle' ? host(b, (garrison({ host: all }) / b.weight) * odds(run), GRADE[run.step]) : host(b, Math.min(MIGHT[run.step] * odds(run), all * 0.7), GRADE[run.step]);
  return braced(list, knows(run)).map((m, i) => ({ ...m, men: Math.max(4, m.men! - (cut[i] ?? 0)) }));
}

// ---- the evening before: 50 men beside the road he has to come down
/** What came of it, if you've been out before this battle. */
export const picked = (run: Run): Raid | null => (run.raid && run.raid.step === run.step && run.raid.id === stop(run).id ? run.raid : null);
/** One evening for each battle, and only where he has to march. */
export const marching = (run: Run): string => (run.raid?.step === run.step ? '' : next(run).march ?? '');
/** Two small units you could send. */
export type Party = { kinds: [Kind, Kind]; men: number };
/** Up to four, from the men you have: the lightest first. */
export function parties(run: Run): Party[] {
  const have = (k: Kind, n: number) => men(run, k) >= n + LEAST, bows = (['bow', 'ranger', 'gun'] as const).filter((k) => have(k, 25)), foot = (['sword', 'spear', 'guard'] as const).filter((k) => have(k, 25)), out: Party[] = [];
  for (const k of bows) if (have(k, 50)) out.push({ kinds: [k, k], men: 50 });
  if (bows[0] && foot[0]) out.push({ kinds: [bows[0], foot[0]], men: 50 }); if (men(run, 'horse') >= 30) out.push({ kinds: ['horse', 'horse'], men: Math.min(50, Math.floor(men(run, 'horse') / 2) * 2) });
  for (const k of foot) if (have(k, 50)) out.push({ kinds: [k, k], men: 50 });
  return out.slice(0, 4);
}
/** The road through the woods, with his whole army on its way and your two units among the trees. */
export function raid(run: Run, p: Party): Sim {
  const b = next(run); place(b.id, run.seed * 10 + run.step, run.step); const all = theirs(run), list = column(all); place('march', run.seed * 10 + run.step + 5, run.step); land.sky = run.sky;
  const woods = [...land.woods].sort((a, c) => Math.abs(a.y + 8) - Math.abs(c.y + 8)), a = woods[0] ?? { x: -30, y: -10 }, c = woods.slice(1).find((w) => w.x * a.x > 0) ?? woods[1] ?? { x: a.x, y: a.y + 24 }, n = p.men / 2;
  const mine = p.kinds.map((kind, i): Muster => { const w = i ? c : a; return { kind, men: n, x: w.x, y: w.y, f: w.x < 0 ? 0 : Math.PI, cols: kind === 'horse' ? 6 : 9, grade: run.grade[kind] ?? 1, quiver: run.quiver, pace: LIGHT[kind] ?? 1 }; });
  mine.forEach((m) => { m.haste = HASTE; });
  return new Sim(mine, list, run.seed + run.step * 13, { kind: 'raid', secs: DUSK, all: all.reduce((k, m) => k + m.men!, 0) });
}
/** They pick their moment: arrows come faster than in a battle. And of those who ran for their lives, so many never turn up again. */
const HASTE = 1.35, STRAYS = 1 / 3;
/** Counts who didn't come back, on both sides. Nobody picks up your wounded out there. */
export function raided(run: Run, sim: Sim): Raid {
  const cut: number[] = []; let lost = 0;
  for (const u of sim.units) { const fell = u.total - u.men.length + (u.side && u.state !== 'ok' && !u.home ? Math.round(u.men.length * STRAYS) : 0); if (u.side) cut[u.tag] = (cut[u.tag] ?? 0) + fell; else { lost += fell; run.killed += u.kills; if (fell) add(run, u.kind, -fell); } }
  const all = Array.from(cut, (n) => n ?? 0); run.host = Math.max(150, run.host - all.reduce((a, n) => a + n, 0)); run.lost += lost; return (run.raid = { step: run.step, id: stop(run).id, cut: all, lost });
}
/** What he's sure of about you: at most two things. He's had longest to think about it at the castle. */
export function knows(run: Pick<Run, 'mind' | 'step'>): Knows {
  const all = (Object.entries(run.mind) as [Trick, number][]).map(([t, m]) => [t, clamp((m - 0.3) / 0.35 + (run.step === LAST && m > 0.25 ? 0.2 : 0), 0, 1)] as const).filter(([, k]) => k > 0.12).sort((a, b) => b[1] - a[1]); return Object.fromEntries(all.slice(0, 2));
}
/** The same men, armed for you. */
export function braced(list: Muster[], k: Knows): Muster[] {
  const out = list.map((m) => ({ ...m })), of = (...q: Kind[]) => out.filter((m) => q.includes(m.kind)).sort((a, b) => (b.men ?? 0) - (a.men ?? 0));
  if (k.shot) { // shields for his foot, and more riders for your archers
    const foot = of('spear', 'guard', 'sword'); foot.slice(0, Math.ceil(foot.length * k.shot)).forEach((m) => { m.boards = true; });
    const b = of('bow')[0]; if (b && b.men! > 24) { const n = Math.round(b.men! * 0.45); b.men! -= n; const h = of('horse')[0]; if (h) h.men! += Math.round(n * 0.6); else out.push({ kind: 'horse', men: Math.round(n * 0.6), x: b.x > 0 ? 46 : -46, y: Math.min(92, b.y + 8), grade: b.grade, post: b.post }); }
  }
  if (k.horse) of('sword').slice(0, k.horse > 0.5 ? 2 : 1).forEach((m) => { m.kind = 'spear'; });
  if (k.wall) { const a = of('spear')[0]; if (a) { a.kind = 'gun'; a.men = Math.round(a.men! * 0.75); delete a.cols; } if (k.wall > 0.55) { const c = of('spear')[0]; if (c) { c.kind = 'bow'; c.men = Math.round(c.men! * 0.85); } } }
  if (k.blade) of('sword', 'spear').slice(0, k.blade > 0.5 ? 2 : 1).forEach((m) => { m.kind = 'guard'; m.men = Math.round(m.men! * 0.8); });
  return out;
}
/** He looks at how his men died. */
export function learn(run: Run, sim: Sim): void {
  const got: Record<Trick, number> = { shot: 0, horse: 0, wall: 0, blade: 0 }; for (const u of sim.units) if (!u.side) { got.shot += u.shot; got[u.kind === 'horse' || u.kind === 'general' ? 'horse' : u.kind === 'spear' || u.kind === 'guard' ? 'wall' : 'blade'] += u.kills - u.shot; }
  const all = Object.values(got).reduce((a, b) => a + b, 0); if (all) for (const t of Object.keys(got) as Trick[]) run.mind[t] = (run.mind[t] ?? 0) * 0.45 + (got[t] / all) * 0.55;
}
/** Days go by: more men for him, your wounded get up, and the weather may turn. */
export function wait(run: Run, days = 1): void { for (; days > 0; days--) { run.day++; run.host += RAISE; heal(run, 0.6); } sky(run); }
export function heal(run: Run, share: number): void { for (const k of ORDER) { const n = run.hurt[k] ?? 0, up = n < 8 ? n : Math.round(n * share); if (up) { add(run, k, up); run.hurt[k] = n - up; } } }
export const wounded = (run: Run): number => ORDER.reduce((n, k) => n + (run.hurt[k] ?? 0), 0);
const sky = (run: Run) => { const r = rng(run.seed * 401 + run.day * 53 + run.step * 7); for (let i = 0; i < 3; i++) r(); const v = r(); run.sky = !run.step || v < 0.58 ? 'clear' : v < 0.84 ? 'rain' : 'fog'; };
/** Of those who fell, some get up again at once, and some need days. The rest stay where they are. */
const FIT = 0.45, HURT = 0.4;
/** Those who ran come back, some of the fallen get up again, you get what you fought for, he counts what he has left, and the castle is a battle nearer. */
export function won(run: Run, sim: Sim): void {
  const us = sim.units.filter((u) => u.side === 0), s = stop(run); run.path = [...run.path.slice(0, run.step), run.rows[run.step].indexOf(s)];
  run.day++; heal(run, 0.5); const hurt = { ...run.hurt };
  run.army = us.map((u) => { const fell = u.total - u.men.length, fit = Math.round(fell * FIT), bad = Math.round(fell * HURT); run.lost += fell - fit - bad; hurt[u.kind] = (hurt[u.kind] ?? 0) + bad; return { kind: u.kind, men: u.men.length + fit }; }); run.hurt = hurt;
  run.host = Math.max(150, run.host - sim.units.reduce((n, u) => n + (u.side ? u.total - u.men.length : 0), 0)); const knew = knows(run); learn(run, sim); run.word = (Object.keys(knows(run)) as Trick[]).find((t) => !knew[t]) ?? '';
  run.killed += us.reduce((n, u) => n + u.kills, 0); run.edge = 1; PRIZES[s.prize]?.take(run, much(run, s)); run.step++; tidy(run); if (run.step <= LAST) night(run);
}
/** What winning a place brings: more further on, and more where it's hard. */
export type Prize = { kind: Kind | 'arrows' | 'steel'; text: (n: number) => string; take: (run: Run, n: number) => void; n: number };
const troop = (kind: Kind, n: number, what: string): Prize => ({ kind, n, text: (k) => `${k} ${what}`, take: (r, k) => add(r, kind, k) });
export const PRIZES: Record<string, Prize> = {
  spears: troop('spear', 45, 'spears'), guards: troop('guard', 22, 'naginatas'), swords: troop('sword', 25, 'samurai'), bows: troop('bow', 30, 'archers'), rangers: troop('ranger', 20, 'yumi samurai'), guns: troop('gun', 24, 'matchlocks'), horses: troop('horse', 18, 'riders'),
  arrows: { kind: 'arrows', n: 25, text: (k) => `${k}% more ammunition`, take: (r, k) => { r.quiver = Math.min(2.5, r.quiver + k / 100); } },
  steel: { kind: 'steel', n: 6, text: () => 'better weapons for all', take: (r, k) => better(r, k / 100, ...ORDER) },
};
export const much = (run: Run, s: Stop): number => Math.round((PRIZES[s.prize]?.n ?? 0) * (1 + 0.12 * run.rows.findIndex((row) => row.includes(s))) * (s.hard ? 1.6 : 1));
export const prize = (run: Run, s: Stop): string => PRIZES[s.prize]?.text(much(run, s)) ?? '';

// ---- camp. You take one of three offers
export type Offer = { id: string; name: string; text: string; kind?: Kind; ok?: (run: Run) => boolean; take: (run: Run) => void };
export const better = (run: Run, by: number, ...k: Kind[]) => { for (const q of k) run.grade[q] = (run.grade[q] ?? 1) + by; };
export const OFFERS: Offer[] = [
  { id: 'farmers', name: 'Farmers', text: '80 farmers with spears join you', kind: 'spear', take: (r) => add(r, 'spear', 80) },
  { id: 'ronin', name: 'Samurai without a lord', text: '40 samurai join you', kind: 'sword', take: (r) => add(r, 'sword', 40) },
  { id: 'monks', name: 'Warrior monks', text: '35 monks with naginatas and heavy armour join you', kind: 'guard', take: (r) => add(r, 'guard', 35) },
  { id: 'yumi', name: 'Yumi samurai', text: '32 samurai with bows and swords join you', kind: 'ranger', take: (r) => add(r, 'ranger', 32) },
  { id: 'hunters', name: 'Hunters', text: '45 archers join you', kind: 'bow', take: (r) => add(r, 'bow', 45) },
  { id: 'herd', name: 'A horse trader', text: '50 of your spearmen become cavalry', kind: 'horse', ok: (r) => men(r, 'spear') >= 110, take: (r) => { add(r, 'spear', -50); add(r, 'horse', 50); } },
  { id: 'guns', name: 'Gun traders', text: '40 men with matchlock guns join you', kind: 'gun', take: (r) => add(r, 'gun', 40) },
  { id: 'captain', name: 'An experienced captain', text: 'He gives soldiers near him courage and brings back those who run away', kind: 'general', ok: (r) => !men(r, 'general') && r.army.length < MOST, take: (r) => add(r, 'general', 14) },
  { id: 'fletcher', name: 'An arrow maker', text: '50% more ammunition for your archers and guns', kind: 'bow', ok: (r) => r.quiver < 2 && men(r, 'bow') + men(r, 'gun') + men(r, 'ranger') > 30, take: (r) => { r.quiver += 0.5; } },
  { id: 'smith', name: 'A swordsmith', text: 'Your samurai, naginatas and cavalry fight much better', kind: 'sword', ok: (r) => men(r, 'sword') + men(r, 'ranger') + men(r, 'guard') + men(r, 'horse') > 30, take: (r) => better(r, 0.18, 'sword', 'ranger', 'guard', 'horse') },
  { id: 'spears', name: 'A spear maker', text: 'Your spearmen fight much better', kind: 'spear', ok: (r) => men(r, 'spear') > 60, take: (r) => better(r, 0.16, 'spear') },
  { id: 'drill', name: 'A sword master', text: 'Your whole army fights better, but Karasu gets 60 men', take: (r) => { better(r, 0.09, ...ORDER); wait(r); } },
  { id: 'boards', name: 'A carpenter', text: 'Shields for your spearmen. They stop most arrows and bullets from the front', kind: 'spear', ok: (r) => men(r, 'spear') >= 60 && !r.marks.includes('boards'), take: (r) => { r.marks.push('boards'); } },
  { id: 'actors', name: 'Travelling actors', text: 'They pretend to be your army and confuse Karasu. He forgets how you fight', ok: (r) => Object.keys(knows(r)).length > 0, take: (r) => { r.mind = {}; } },
  { id: 'healer', name: 'A doctor', text: 'All your wounded soldiers recover', ok: (r) => wounded(r) > 24, take: (r) => { heal(r, 1); for (const s of r.army) s.men += Math.round(s.men / 20); } },
];
export const offer = (id: string) => OFFERS.find((o) => o.id === id)!;
function night(run: Run): void {
  const r = dice(run, 5); run.news = ''; sky(run);
  if (run.step > 2 && run.marks.includes('kind') && !run.marks.includes('paid')) { run.marks.push('paid'); add(run, 'spear', 30); run.news = '30 more villagers have come from the village you saved.'; }
  run.offers = OFFERS.filter((o) => !o.ok || o.ok(run)).map((o) => [r(), o.id] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, id]) => id);
  run.story = tale(run, r)?.id ?? null;
}
/** Your answer to the story that's waiting. Returns what came of it. */
export function answer(run: Run, i: number): string {
  const s = story(run.story ?? ''), c = s?.choices[i]; if (!s || !c) return ''; const said = c.go(run, dice(run, 77 + i * 13)); run.seen.push(s.id); run.took.push(`${s.id}${i + 1}`); run.story = null; tidy(run); return said;
}
export function take(run: Run, id: string): void { if (!run.offers.includes(id)) return; offer(id).take(run); run.took.push(id); run.offers = []; }

/** In a few words, for the notes: spear250+50 sword36+36 … */
export const roll = (army: Squad[]) => ORDER.flatMap((k) => { const us = army.filter((s) => s.kind === k); return us.length ? [`${k}${us.map((s) => s.men).join('+')}`] : []; }).join(' ');
/** A battle by itself, outside a run: `size` 1 is 500 men, and `fair` makes them as many as you. */
export function single(id: PlaceId, seed: number, size: number, fair: boolean, army: Squad[], same = false, sky: Sky = 'clear', mind: Knows = {}): Sim {
  if (!same) place(id, seed, id === 'castle' ? 5 : seed % 5); land.sky = sky; const b = battle(id), n = 500 * size;
  return new Sim(stand(army), braced(host(b, fair ? n / clamp(b.weight, 0.9, 9) : n * 1.45, fair ? 1 : size > 1 ? 0.78 : 0.84), mind), seed, b.goal());
}
