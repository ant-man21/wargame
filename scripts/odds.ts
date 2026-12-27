// Plays battles and whole runs with different kinds of player, and says who wins. No drawing.
//   node scripts/odds.ts run 12 one 0            twelve runs, from seed 0: how far each got
//   node scripts/odds.ts village 12 one 0 3      one battle twelve times, as the fourth of a run (without the last number: where it usually comes)
//   ARMY="spear186 guard154 ranger114+127" fights that one battle with exactly this army, written as in the owner's notes
//   node scripts/odds.ts raid 6 one 0 2 rain     the evening before the third battle: everybody that army could send. RAID=1 sends the first party before each battle of a run
//   KNOWS="shot1 wall0.5" is what he's learned about you, SKY=rain or fog the weather, and FOES=700 how many there'd be on open ground
//   a style as another word plays that army: anvil, rush, rain, wall
//   players: way (an order every 2.6 seconds, the way that army wants it), one (one order every five seconds), owner (how the owner fought at first), stand (the same, but the spears don't move), nothing, charge, kite (shoots from as far as it can and lets nobody else fight)
import { BATTLES, battle, host } from '../src/battles.ts';
import { Captain } from '../src/captain.ts';
import { type Sky, barY, land, thick } from '../src/land.ts';
import { type PlaceId, place } from '../src/places.ts';
import { Column } from '../src/raid.ts';
import { GRADE, MIGHT, ARMIES, type Party, type Run, marching, parties, raid, raided, braced, knows, wait, wounded, answer, begin, choose, field, join, men, next, odds, roll, split, stand, take, ways, won } from '../src/run.ts';
import { Sim, type Unit } from '../src/sim.ts';
import { story } from '../src/stories.ts';
import { type Kind, shoots } from '../src/units.ts';

const [what = 'run', count = '8', who = 'one', start = '0', step = ''] = process.argv.slice(2), n = +count, from = +start;
const d = (a: Unit, b: Unit) => Math.hypot(a.cx - b.cx, a.cy - b.cy), near = (u: Unit, foes: Unit[]) => foes.reduce((b, f) => (d(u, f) < d(u, b) ? f : b));
/** Seconds of battle between the orders of somebody playing with one finger. */
const THUMB = 5;
let thumb = 0, eager = 0, holding = false, mind: ReturnType<typeof knows> = {};
type Play = (s: Sim, mine: Unit[], foes: Unit[]) => void;

/** They stand and wait for you: shoot first, then the spears, then the rest, and the horses at whoever shoots. */
const press: Play = (s, mine, foes) => {
  const idle = (u: Unit) => !u.foe || u.foe.state !== 'ok', bows = mine.filter((u) => shoots(u.kind)), foot = mine.filter((u) => u.kind === 'spear' || u.kind === 'sword' || u.kind === 'giant'), horse = mine.filter((u) => u.kind === 'horse');
  const lazy = bows.find(idle); if (lazy) { for (const u of bows) if (idle(u)) s.attack(u, near(u, foes)); return; }
  if (s.time < 28 && bows.some((u) => u.men.some((m) => m.ammo > 4))) return;
  const spear = foot.filter((u) => u.kind === 'spear' && idle(u) && u.contact < 0.05).sort((a, b) => b.men.length - a.men.length)[0]; if (spear) { s.attack(spear, near(spear, foes)); return; }
  const next = foot.find((u) => idle(u) && u.contact < 0.05); if (next) { const busy = foes.filter((f) => f.contact > 0.1); s.attack(next, near(next, busy.length ? busy : foes)); return; }
  const h = horse.find(idle); if (h && foes.some((f) => f.contact > 0.1)) { const soft = foes.filter((f) => shoots(f.kind) || f.contact > 0.1); s.attack(h, near(h, soft)); return; }
  const g = s.goal; if (g.kind === 'take') { const free = foot.find((u) => u.contact < 0.05 && idle(u) && Math.hypot(u.cx - g.x, u.cy - g.y) > 8); if (free) s.follow(free, [{ x: g.x, y: g.y }], null); }
};
const players: Record<string, Play> = {
  nothing: () => {},
  charge: (s, mine, foes) => mine.forEach((u) => { if (!u.foe || u.foe.state !== 'ok') s.attack(u, near(u, foes)); }),
  // a person with one finger: looks, picks one unit, gives it one simple order, looks again
  one: (s, mine, foes) => {
    if (s.time < thumb) return; thumb = s.time + THUMB;
    const ready = mine.find((u) => (u.kind === 'sword' || u.kind === 'horse') && u.near < 10 && !u.rest && s.rand() < 0.5); if (ready) { s.skill(ready); return; }
    const g = s.goal; // nobody near the place: walk in
    if (g.kind === 'take' && foes.filter((f) => Math.hypot(f.cx - g.x, f.cy - g.y) < g.r + f.r).length === 0) { const u = mine.filter((q) => !shoots(q.kind) && q.contact < 0.05).sort((a, b) => b.men.length - a.men.length)[0]; if (u && Math.hypot(u.cx - g.x, u.cy - g.y) > 7) { s.follow(u, [{ x: g.x, y: g.y }], null); return; } }
    if (foes.every((f) => f.post || (f.order === 'hold' && f.contact < 0.05)) || (land.wall !== null && !foes.some((f) => f.near < 12 && f.cy < land.wall!)) || eager > 50) { press(s, mine, foes); return; }
    const free = mine.filter((u) => (!u.foe || u.foe.state !== 'ok') && u.contact < 0.05 && u.kind !== 'general'), hurt = mine.filter((u) => u.contact > 0.1).sort((a, b) => a.morale - b.morale)[0];
    const volley = mine.find((u) => shoots(u.kind) && !u.rest && u.near < 36), lead = mine.find((u) => u.kind === 'general' && !u.rest);
    if (lead && s.units.some((v) => v.side === 0 && v.state === 'rout')) { s.skill(lead); return; }
    const help = free.filter((u) => !shoots(u.kind) && u.kind !== 'spear').sort((a, b) => (hurt ? d(a, hurt) - d(b, hurt) : 0))[0];
    if (help && hurt) { s.attack(help, near(hurt, foes)); return; }
    if (volley) s.skill(volley);
  },
  // how the owner fought their first five battles: whoever is near an enemy attacks it, spears too, and nobody stands
  owner: (s, mine, foes) => {
    if (s.time < thumb) return; thumb = s.time + 2.4;
    const ready = mine.find((u) => (u.kind === 'sword' || u.kind === 'horse') && u.contact > 0.1 && !u.rest && s.rand() < 0.4); if (ready) { s.skill(ready); return; }
    const free = mine.filter((u) => u.kind !== 'general' && (u.near < 34 || eager > 50) && (!u.foe || u.foe.state !== 'ok')).sort((a, b) => a.near - b.near)[0]; if (free) s.attack(free, near(free, foes));
  },
  // the same, but the spears stay where they are as long as anybody is coming to them
  stand: (s, mine, foes) => players.owner(s, foes.every((f) => f.post) || eager > 50 ? mine : mine.filter((u) => u.kind !== 'spear'), foes),
};
/** Swords and naginatas go at them, archers with swords draw when it gets close, spears stand, and horses look for backs and bows. */
players.way = (s, mine, foes) => {
  if (s.time < thumb) return; thumb = s.time + 2.6; const idle = (u: Unit) => !u.foe || u.foe.state !== 'ok', posted = foes.every((f) => f.post), g = s.goal, home = g.kind === 'keep' || g.kind === 'hold' || !!holding;
  const skill = mine.find((u) => !u.rest && !u.on && u.kind !== 'spear' && (u.kind === 'ranger' ? u.near < 13 : u.kind === 'general' ? s.units.some((v) => !v.side && v.state === 'rout') : u.kind === 'bow' || u.kind === 'gun' ? u.near < 34 : u.near < 9 && !idle(u))); if (skill && s.rand() < 0.7) { s.skill(skill); return; }
  const drawn = mine.find((u) => u.kind === 'ranger' && u.on && idle(u)); if (drawn) { s.attack(drawn, near(drawn, foes)); return; }
  const shooter = mine.find((u) => shoots(u.kind) && idle(u) && u.near < 75); if (shooter) { s.attack(shooter, near(shooter, foes)); return; }
  if (posted && s.time < 26 && mine.some((u) => shoots(u.kind))) return; // let them shoot first
  if (g.kind === 'head') { const lord = foes.find((f) => f.kind === 'general'), h = mine.find((u) => (u.kind === 'horse' || u.kind === 'sword') && u.foe !== lord && s.time > 34 && u.contact < 0.1); if (lord && h) { s.attack(h, lord); return; } }
  const far = home ? 30 : 95, foot = mine.filter((u) => (u.kind === 'sword' || u.kind === 'guard' || u.kind === 'giant') && idle(u) && u.near < far).sort((a, b) => a.near - b.near)[0]; if (foot) { s.attack(foot, near(foot, foes)); return; }
  const h = mine.find((u) => u.kind === 'horse' && idle(u) && u.near < 70); if (h && foes.some((f) => f.contact > 0.1)) { s.attack(h, near(h, foes.filter((f) => shoots(f.kind) || f.contact > 0.1))); return; }
  if (g.kind === 'take' && !foes.some((f) => Math.hypot(f.cx - g.x, f.cy - g.y) < g.r + f.r)) { const u = mine.filter((q) => !shoots(q.kind) && q.contact < 0.05 && Math.hypot(q.cx - g.x, q.cy - g.y) > 7).sort((a, b) => b.men.length - a.men.length)[0]; if (u) { s.follow(u, [{ x: g.x, y: g.y }], null); return; } }
  const spear = mine.filter((u) => u.kind === 'spear' && idle(u) && u.contact < 0.05).sort((a, b) => a.near - b.near)[0]; if (spear && (posted || eager > 14) && !home) s.attack(spear, near(spear, foes));
};
/** How the owner took the castle with yumi samurai: everybody who shoots goes to where they just reach, and the rest stand and watch until somebody comes. */
players.kite = (s, mine, foes) => {
  if (s.time < thumb) return; thumb = s.time + 2.6; const idle = (u: Unit) => !u.foe || u.foe.state !== 'ok', bows = mine.filter((u) => shoots(u.kind) && u.men.some((m) => m.ammo > 0));
  const caught = bows.find((u) => u.kind === 'ranger' && u.near < 8 && !u.on && !u.rest); if (caught) { s.skill(caught); return; }
  const lazy = bows.filter(idle); if (lazy.length) { for (const u of lazy) s.attack(u, near(u, foes)); return; }
  const threat = foes.filter((f) => bows.some((b) => d(b, f) < 34) || f.contact > 0.1), help = mine.find((u) => !shoots(u.kind) && idle(u) && u.contact < 0.05 && threat.length); if (help) { s.attack(help, near(help, threat)); return; }
  if (!bows.length || eager > 45) { thumb = 0; players.way(s, mine, foes); }
};
/** What a sensible person does with their army first. `whole` as the last word: never splits the spears. */
const style = ARMIES.find((q) => process.argv.includes(q.id))?.id ?? 'anvil', whole = process.argv.includes('whole'), sides = (id: string) => id === 'forest' || id === 'raid';
const share = (run: Run, id: string) => { while (run.army.filter((q) => q.kind === 'spear').length > 1) join(run, 'spear'); if (whole) return; if (id === 'bridges') split(run, 'spear'); if (sides(id)) { split(run, 'spear'); split(run, 'spear'); } };
/** And before Begin: at a river, stand at the bridges; in the woods, watch both sides. */
function ready(s: Sim, id: string): void {
  if (sides(id) && !whole && who !== 'nothing') { const foot = s.standing(0).filter((u) => u.kind === 'spear').sort((a, b) => b.men.length - a.men.length); foot.forEach((u, i) => { if (i) s.go({ u, x: i === 1 ? -26 : 26, y: land.line - 22, f: i === 1 ? Math.PI : 0, cols: Math.max(8, Math.round(Math.sqrt(u.men.length * 4))) }); }); s.standing(0).filter((u) => u.kind === 'sword').forEach((u, i) => s.go({ u, x: i ? 8 : -8, y: land.line - 32, f: Math.PI / 2, cols: 9 })); for (let i = 0; i < 300; i++) s.step(1 / 30); }
  if (!land.stream?.deep || who === 'nothing') return;
  const mine = s.standing(0), foot = mine.filter((u) => u.kind === 'spear').sort((a, b) => b.men.length - a.men.length);
  land.gaps.forEach((g, i) => { const u = foot[i]; if (u) s.go({ u, x: g.x, y: barY(g.x) - thick(g.x) - 11, f: Math.PI / 2, cols: Math.max(8, Math.round(Math.sqrt(u.men.length * 3))) }); });
  for (let i = 0; i < 300; i++) s.step(1 / 30);
}
const play = players[who]; let spent = 0, steps = 0;
function fight(s: Sim, id: string): void {
  holding = id === 'hill' || id === 'bridges';
  ready(s, id); const c = new Captain(s, 1, mind); s.deploy = false; s.time = 0; thumb = 5; eager = 0; let t = 0;
  while (s.winner === null && s.time < 420) {
    const a = performance.now(); s.step(1 / 30); spent += performance.now() - a; steps++;
    c.update(1 / 30); s.events.length = 0;
    if ((t += 1 / 30) > 0.5) { t = 0; const foes = s.standing(1), mine = s.standing(0); eager = mine.some((u) => u.contact > 0.03) ? 0 : eager + 0.5; if (foes.length && mine.length) play(s, mine, foes); }
  }
}
/** Waits among the trees for archers or guns, hits them, and gets out before anybody comes close. Shooters slip away along the trees and shoot again. */
function skirmish(run: Run, p: Party): Sim {
  const s = raid(run, p), c = new Column(s), at = new Map<Unit, number>(); s.deploy = false; let t = 0;
  while (s.winner === null) {
    s.step(1 / 30); c.update(1 / 30); s.events.length = 0; if ((t += 1 / 30) < 0.8) continue; t = 0; const foes = s.standing(1), foot = foes.filter((f) => f.kind !== 'horse'); if (foot.length) for (const u of s.standing(0)) if (!u.home) {
      const bow = shoots(u.kind), reach = foot.filter((f) => d(u, f) - f.r < (bow ? s.range(u) * 0.8 : 34)).sort((a, b) => d(u, a) - d(u, b)), soft = reach.find((f) => shoots(f.kind)) ?? (s.time > 55 || !u.quiet ? reach[0] : undefined), by = foes.filter((f) => f.foe === u || d(f, u) < 24).sort((a, b) => d(a, u) - d(b, u))[0];
      if (u.men.length < u.total * 0.6 || (bow && ((by?.kind === 'horse' && u.near < 40) || !u.men.some((m) => m.ammo))) || (at.has(u) && u.contact > 0.1 && s.time - at.get(u)! > (u.kind === 'horse' ? 11 : 15))) { s.leave(u); continue; }
      if (bow && by && !shoots(by.kind) && u.near < 13 && u.order !== 'move') { const y = u.cy + (u.cy > by.cy ? 30 : -30); if (Math.abs(y) > 80) s.leave(u); else s.follow(u, [{ x: u.cx + Math.sign(u.cx) * 4, y }], null); continue; }
      if (u.order === 'hold' && soft) { s.attack(u, soft); if (!at.has(u)) at.set(u, s.time); }
    }
  }
  return s;
}
const stuck = (s: Sim) => { if (s.winner === null) console.log(`  never ended: goal ${s.taken.toFixed(0)}; ${s.units.filter((u) => u.men.length && u.state !== 'gone').map((u) => `${u.side ? 'their' : 'your'} ${u.kind} ${u.men.length} ${u.state} ${u.order}${u.post ? ' post' : ''} at ${u.cx.toFixed(0)},${u.cy.toFixed(0)}`).join('; ')}`); };

const LIKES: Record<string, string[]> = { anvil: ['captain', 'spears', 'farmers', 'smith', 'ronin'], rush: ['ronin', 'smith', 'captain', 'drill', 'monks', 'yumi'], rain: ['yumi', 'fletcher', 'smith', 'captain', 'monks'], wall: ['monks', 'smith', 'captain', 'yumi', 'drill'] };
if (what === 'raid') {
  const at = +step || 2; for (const i of parties(begin(1, style)).keys()) { let down = 0, lost = 0, all = 0, secs = 0, k = 0, name = ''; const each: string[] = [];
    for (let seed = from + 1; seed <= from + n; seed++) { const run = begin(seed, style); run.step = at; const w = ways(run).find((q) => { choose(run, q); return marching(run); }); if (w === undefined) continue; k++; const f = field(run); all += f.count(1) + f.later.reduce((q, m) => q + (m.men ?? 0), 0); const p = parties(run)[i]; name = p.kinds.join('+'); const s = skirmish(run, p), r = raided(run, s), fell = r.cut.reduce((a, b) => a + b, 0); down += fell; lost += r.lost; secs += s.time; each.push(`${fell}/${r.lost}`); }
    console.log(`${style.padEnd(5)} ${name.padEnd(13)} ${Math.round(down / k)} of ${Math.round(all / k)} down for ${Math.round(lost / k)} lost, ${Math.round(secs / k)}s   ${each.join(' ')}`); }
} else if (what === 'run') {
  const got: number[] = [];
  for (let i = from; i < from + n; i++) {
    const run: Run = begin(i + 1, style), road: string[] = []; let k = i;
    while (run.step < run.rows.length) {
      const s0 = story(run.story ?? ''); if (s0) { let c = k++ % s0.choices.length; while (s0.choices[c].ok && !s0.choices[c].ok!(run)) c = (c + 1) % s0.choices.length; answer(run, c); }
      take(run, [...LIKES[style], ...run.offers].find((o) => run.offers.includes(o))!); choose(run, ways(run)[k % ways(run).length]);
      if (wounded(run) > 45 || (run.sky !== 'clear' && style === 'rain')) wait(run); mind = knows(run);
      if (process.env.RAID && marching(run) && parties(run)[0]) { const out = skirmish(run, parties(run)[0]), r = raided(run, out); road.push(`(evening: ${r.cut.reduce((a, b) => a + b, 0)} for ${r.lost})`); } const id = next(run).id; share(run, id); const had = men(run), edge = odds(run), s = field(run); fight(s, id); stuck(s); road.push(`${id} ${had}v${s.units.reduce((q, u) => q + u.side * u.total, 0)}${edge === 1 ? '' : ` x${edge.toFixed(2)}`}${run.sky === 'clear' ? '' : ` ${run.sky}`}${Object.keys(mind).length ? ` knows ${Object.entries(mind).map(([a, q]) => `${a}${q!.toFixed(1)}`).join('+')}` : ''} ${s.winner === 0 ? 'won' : 'LOST'} ${s.time.toFixed(0)}s left ${s.count(0)}, he has ${run.host}`);
      if (s.winner !== 0) break; won(run, s);
    }
    got.push(run.step); console.log(`  run ${i + 1}: ${road.join(' | ')}`);
  }
  console.log(`${style} ${who} won ${(got.reduce((a, b) => a + b, 0) / n).toFixed(1)} battles a run; ${got.filter((g) => g === 6).length} of ${n} took the castle; ${[1, 2, 3, 4, 5, 6].map((k) => `${got.filter((g) => g >= k).length} past ${k}`).join(', ')}`);
} else for (const b of what === 'all' ? BATTLES : what.split(',').map((q) => battle(q as PlaceId))) {
  let w = 0, secs = 0, left = 0, theirs = 0, wins = 0; const at = step && +step >= 0 ? +step : b.id === 'meadow' ? 0 : b.id === 'castle' ? 5 : 2;
  for (let i = from; i < from + n; i++) {
    const run = begin(i + 1, style); for (let k = 0; k < at; k++) for (const s of run.army) s.men = Math.round(s.men * 1.09); // what a run usually brings in
    if (process.env.ARMY) run.army = process.env.ARMY.split(' ').flatMap((q) => { const [, kind, sizes] = /^([a-z]+)([\d+]+)$/.exec(q)!; return sizes.split('+').map((m) => ({ kind: kind as Kind, men: +m })); }); else share(run, b.id);
    place(b.id, i * 10 + at, at); land.sky = (process.env.SKY ?? 'clear') as Sky; if (process.env.KNOWS) mind = Object.fromEntries(process.env.KNOWS.split(' ').map((q) => [q.replace(/[\d.]/g, ''), +q.replace(/[a-z]/g, '')])); const s = new Sim(stand(run.army, run), braced(host(b, +(process.env.FOES ?? MIGHT[at]), GRADE[at]), mind), i + 1, b.goal()); fight(s, b.id); stuck(s);
    if (s.winner === 0) { w++; wins += s.count(0); } secs += s.time; left += s.count(0); theirs += s.count(1);
    if (n < 3) console.log(`  ${roll(run.army)}; they were ${s.units.filter((u) => u.side).map((u) => `${u.kind}${u.total}-${u.kills}`).join(' ')}; yours killed ${s.units.filter((u) => !u.side).map((u) => `${u.kind}${u.kills}`).join(' ')}`);
  }
  console.log(`${b.id.padEnd(9)} ${style.padEnd(5)} ${(who + (whole ? ' whole' : '')).padEnd(9)} step ${at}  wins ${String(w).padStart(2)} of ${n}   ${String(Math.round(secs / n)).padStart(3)}s   your men left ${String(Math.round(left / n)).padStart(4)} (${String(Math.round(wins / (w || 1))).padStart(4)} when won)   theirs ${String(Math.round(theirs / n)).padStart(4)}   a step takes ${(spent / steps).toFixed(1)}ms`);
}
