// Plays the battle with different kinds of player and says who wins. No drawing.
//   npm run odds                 all of them        node scripts/odds.ts 12 plan 2 0 even   (twelve battles, twice the men, from seed 0, a fair fight; `nine` for the first army)
import { Sim, type Unit } from '../src/sim.ts';
import { Captain } from '../src/captain.ts';
import { MATCH, NINE, THEIRS, YOURS, heads, swell } from '../src/armies.ts';
import { shoots } from '../src/units.ts';

const n = +(process.argv[2] ?? 12), only = process.argv[3] ?? '', size = +(process.argv[4] ?? 1), from = +(process.argv[5] ?? 0), FOES = process.argv.includes('even') ? MATCH : THEIRS, MINE = process.argv.includes('nine') ? NINE : YOURS;
const d = (a: Unit, b: Unit) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
const near = (u: Unit, foes: Unit[]) => foes.reduce((b, f) => (d(u, f) < d(u, b) ? f : b));

/** Seconds between the orders of somebody playing with one finger. */
const THUMB = 5;
let thumb = 0;
/** What each player does, about twice a second. */
type Play = (s: Sim, mine: Unit[], foes: Unit[]) => void;
const shooters: Play = (s, mine, foes) => { for (const u of mine) if (shoots(u.kind) && !u.rest && d(u, near(u, foes)) < 36) s.skill(u); };
const wall: Play = (s, mine, foes) => { for (const u of mine) if (u.kind === 'spear' && !u.on && u.near < 24) s.skill(u); void foes; };
const players: Record<string, Play> = {
  'does nothing': () => {},
  'charges everybody': (s, mine, foes) => mine.forEach((u) => { if (!u.foe || u.foe.state !== 'ok') s.attack(u, near(u, foes)); }),
  'only uses skills': (s, mine, foes) => { shooters(s, mine, foes); wall(s, mine, foes); for (const u of mine) if (u.kind === 'general' && !u.rest && s.units.some((v) => v.side === 0 && v.state === 'rout')) s.skill(u); },
  // a person with one finger: looks, picks one unit, gives it one simple order, looks again
  'one finger': (s, mine, foes) => {
    if (s.time < thumb) return; thumb = s.time + THUMB;
    const free = mine.filter((u) => !u.foe && u.contact < 0.05 && u.kind !== 'general'), hurt = mine.filter((u) => u.contact > 0.1).sort((a, b) => a.morale - b.morale)[0];
    const idle = mine.find((u) => u.kind === 'spear' && !u.on && u.near < 30), volley = mine.find((u) => shoots(u.kind) && !u.rest && u.near < 36), lead = mine.find((u) => u.kind === 'general' && !u.rest);
    if (idle) { for (const u of mine) if (u.kind === 'spear' && !u.on) s.skill(u); return; } // slides along the cards
    if (lead && s.units.some((v) => v.side === 0 && v.state === 'rout')) { s.skill(lead); return; }
    const help = free.filter((u) => !shoots(u.kind) && u.kind !== 'spear').sort((a, b) => (hurt ? d(a, hurt) - d(b, hurt) : 0))[0];
    if (help && hurt) { s.attack(help, near(hurt, foes)); return; }
    if (volley) { s.skill(volley); return; }
    const ready = mine.find((u) => (u.kind === 'sword' || u.kind === 'horse') && u.near < 14 && !u.rest); if (ready) s.skill(ready);
  },
  // how the owner fought their first five battles: whoever is near an enemy attacks it, spears too, and nobody stands
  'owner so far': (s, mine, foes) => {
    if (s.time < thumb) return; thumb = s.time + 2.4;
    const ready = mine.find((u) => (u.kind === 'sword' || u.kind === 'horse') && u.contact > 0.1 && !u.rest && s.rand() < 0.4); if (ready) { s.skill(ready); return; }
    const free = mine.filter((u) => u.kind !== 'general' && u.near < 34 && (!u.foe || u.foe.state !== 'ok')).sort((a, b) => a.near - b.near)[0]; if (free) s.attack(free, near(free, foes));
  },
  // the same, but the spears stay where they are
  'owner, spears stand': (s, mine, foes) => players['owner so far'](s, mine.filter((u) => u.kind !== 'spear'), foes),
  // holds the hill behind the spears, plugs gaps with the swords, and takes them from behind with the horses
  plan: (s, mine, foes) => {
    shooters(s, mine, foes); wall(s, mine, foes);
    for (const u of mine) {
      const t = near(u, foes);
      if (u.kind === 'sword' && !u.foe) { const weak = mine.filter((v) => v.kind === 'spear' && v.contact > 0.1).sort((a, b) => a.morale - b.morale)[0]; if (weak && weak.morale < 45) { s.attack(u, near(weak, foes)); s.skill(u); } else if (u.near < 8) s.attack(u, t); }
      if (u.kind === 'horse' && (!u.foe || u.foe.state !== 'ok')) {
        const riders = foes.filter((f) => f.kind === 'horse' && d(u, f) < 45), prey = riders.length ? riders : foes.filter((f) => f.contact > 0.12 || (shoots(f.kind) && s.time > 35));
        if (prey.length) { const f = near(u, prey), side = Math.sign(u.cx) || 1; s.follow(u, [{ x: side * 48, y: (u.cy + f.cy) / 2 }, { x: f.cx + side * 8, y: f.cy + 12 }, { x: f.cx, y: f.cy + 4 }], f); }
      }
      if (u.kind === 'horse' && u.near < 22 && !u.rest) s.skill(u);
      if (u.kind === 'general') { if (!u.rest && (s.units.some((v) => v.side === 0 && v.state === 'rout') || mine.some((v) => v.contact > 0.1 && v.morale < 22))) s.skill(u); else if (mine.length <= 3 && !u.foe) s.attack(u, t); }
    }
  },
};
console.log(`${heads(swell(MINE, size))} against ${heads(swell(FOES, size))}`);
for (const [name, play] of Object.entries(players)) {
  if (!name.startsWith(only)) continue;
  let won = 0, secs = 0, left = 0, foesLeft = 0, long = 0, spent = 0, steps = 0;
  for (let i = from; i < from + n; i++) {
    const s = new Sim(swell(MINE, size), swell(FOES, size), i + 1), c = new Captain(s, 1);
    s.deploy = false; thumb = 6;
    let t = 0;
    while (s.winner === null && s.time < 480) {
      const a = performance.now(); s.step(1 / 30); spent += performance.now() - a; steps++;
      c.update(1 / 30); s.events.length = 0;
      if ((t += 1 / 30) > 0.5) { t = 0; const foes = s.standing(1), mine = s.standing(0); if (foes.length && mine.length) play(s, mine, foes); }
    }
    if (s.winner === 0) won++;
    if (s.winner === null) { long++; console.log(`  seed ${i + 1} never ended: ${s.units.filter((u) => u.men.length && u.state !== 'gone').map((u) => `${u.side ? 'their' : 'your'} ${u.kind} ${u.men.length} ${u.state} ${u.order} at ${u.cx.toFixed(0)},${u.cy.toFixed(0)}`).join('; ')}`); }
    secs += s.time; left += s.count(0); foesLeft += s.count(1);
  }
  console.log(`${name.padEnd(18)} wins ${String(Math.round((won / n) * 100)).padStart(3)}%   ${String(Math.round(secs / n)).padStart(3)}s   your men left ${String(Math.round(left / n)).padStart(4)}   theirs ${String(Math.round(foesLeft / n)).padStart(4)}   never ended ${long}   a step takes ${(spent / steps).toFixed(1)}ms`);
}
