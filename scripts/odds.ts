// Plays battles and whole runs with different kinds of player, and says who wins. No drawing.
//   node scripts/odds.ts run 12 one 0            twelve runs, from seed 0: how far each got
//   node scripts/odds.ts village 12 one 0 3      one battle twelve times, as the fourth of a run (without the last number: where it usually comes)
//   players: one (one order every five seconds), owner (how the owner fought at first), stand (the same, but the spears don't move), nothing, charge
import { BATTLES, battle, host } from '../src/battles.ts';
import { Captain } from '../src/captain.ts';
import { barY, land, thick } from '../src/land.ts';
import { type PlaceId, place } from '../src/places.ts';
import { GRADE, MIGHT, type Run, begin, field, join, men, offer, roll, split, stand, take, won } from '../src/run.ts';
import { Sim, type Unit } from '../src/sim.ts';
import { shoots } from '../src/units.ts';

const [what = 'run', count = '8', who = 'one', start = '0', step = ''] = process.argv.slice(2), n = +count, from = +start;
const d = (a: Unit, b: Unit) => Math.hypot(a.cx - b.cx, a.cy - b.cy), near = (u: Unit, foes: Unit[]) => foes.reduce((b, f) => (d(u, f) < d(u, b) ? f : b));
/** Seconds of battle between the orders of somebody playing with one finger. */
const THUMB = 5;
let thumb = 0, eager = 0;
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
/** What a sensible person does with their army first. `whole` as the last word: never splits the spears. */
const whole = process.argv.includes('whole'), sides = (id: string) => id === 'forest' || id === 'raid';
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
  ready(s, id); const c = new Captain(s, 1); s.deploy = false; s.time = 0; thumb = 5; eager = 0; let t = 0;
  while (s.winner === null && s.time < 420) {
    const a = performance.now(); s.step(1 / 30); spent += performance.now() - a; steps++;
    c.update(1 / 30); s.events.length = 0;
    if ((t += 1 / 30) > 0.5) { t = 0; const foes = s.standing(1), mine = s.standing(0); eager = mine.some((u) => u.contact > 0.03) ? 0 : eager + 0.5; if (foes.length && mine.length) play(s, mine, foes); }
  }
}
const stuck = (s: Sim) => { if (s.winner === null) console.log(`  never ended: goal ${s.taken.toFixed(0)}; ${s.units.filter((u) => u.men.length && u.state !== 'gone').map((u) => `${u.side ? 'their' : 'your'} ${u.kind} ${u.men.length} ${u.state} ${u.order}${u.post ? ' post' : ''} at ${u.cx.toFixed(0)},${u.cy.toFixed(0)}`).join('; ')}`); };

if (what === 'run') {
  const got: number[] = [];
  for (let i = from; i < from + n; i++) {
    const run: Run = begin(i + 1), tale: string[] = [];
    while (run.step < run.road.length) {
      const best = ['captain', 'spears', 'farmers', 'ronin', 'healer', 'smith', 'drill', 'hunters', 'fletcher', 'herd', 'guns'].find((o) => run.offers.includes(o))!; take(run, best);
      const id = run.road[run.step]; share(run, id); const had = men(run), s = field(run); fight(s, id); stuck(s); tale.push(`${id} ${had}v${s.units.reduce((k, u) => k + u.side * u.total, 0)} ${s.winner === 0 ? 'won' : 'LOST'} ${s.time.toFixed(0)}s left ${s.count(0)}`);
      if (s.winner !== 0) break; won(run, s);
    }
    got.push(run.step); console.log(`  run ${i + 1}: ${tale.join(' | ')}`);
  }
  console.log(`${who} won ${(got.reduce((a, b) => a + b, 0) / n).toFixed(1)} battles a run; ${got.filter((g) => g === 6).length} of ${n} took the castle; ${[1, 2, 3, 4, 5, 6].map((k) => `${got.filter((g) => g >= k).length} past ${k}`).join(', ')}`);
} else for (const b of what === 'all' ? BATTLES : [battle(what as PlaceId)]) {
  let w = 0, secs = 0, left = 0, theirs = 0; const at = step ? +step : b.id === 'meadow' ? 0 : b.id === 'castle' ? 5 : 2;
  for (let i = from; i < from + n; i++) {
    const run = begin(i + 1); if (at) { take(run, run.offers.find((o) => offer(o).kind === 'spear') ?? run.offers[0]); }
    share(run, b.id);
    place(b.id, i * 10 + at, at); const s = new Sim(stand(run.army, run), host(b, MIGHT[at], GRADE[at]), i + 1, b.goal()); fight(s, b.id); stuck(s);
    if (s.winner === 0) w++; secs += s.time; left += s.count(0); theirs += s.count(1);
    if (n < 3) console.log(`  ${roll(run.army)}; they were ${s.units.filter((u) => u.side).map((u) => `${u.kind}${u.total}`).join(' ')}`);
  }
  console.log(`${b.id.padEnd(8)} ${(who + (whole ? ' whole' : '')).padEnd(12)} step ${at}  wins ${String(w).padStart(2)} of ${n}   ${String(Math.round(secs / n)).padStart(3)}s   your men left ${String(Math.round(left / n)).padStart(4)}   theirs ${String(Math.round(theirs / n)).padStart(4)}   a step takes ${(spent / steps).toFixed(1)}ms`);
}
