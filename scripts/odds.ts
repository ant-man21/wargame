// Plays the battle with different kinds of player and says who wins. No drawing.
//   npm run odds                 all of them        node scripts/odds.ts 40 plan yokai
import { Sim, type Unit } from '../src/sim.ts';
import { Captain } from '../src/captain.ts';
import { THEIRS, type World, YOURS } from '../src/armies.ts';
import { shoots } from '../src/units.ts';

const n = +(process.argv[2] ?? 30), only = process.argv[3], worlds = process.argv[4] ? [process.argv[4] as World] : (['sengoku', 'yokai'] as World[]);
const d = (a: Unit, b: Unit) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
const near = (u: Unit, foes: Unit[]) => foes.reduce((b, f) => (d(u, f) < d(u, b) ? f : b));

/** What each player does, about twice a second. */
const players: Record<string, (s: Sim, mine: Unit[], foes: Unit[]) => void> = {
  'does nothing': () => {},
  'charges everybody': (s, mine, foes) => mine.forEach((u) => { if (!u.foe || u.foe.state !== 'ok') s.attack(u, near(u, foes)); }),
  // hold the hill behind spears, swords plug the gap, horses take them from behind
  plan: (s, mine, foes) => {
    for (const u of mine) {
      const t = near(u, foes), k = d(u, t);
      if (u.kind === 'yari') { if (!u.on && k < 40) s.skill(u); }
      else if (u.kind === 'katana') { if (k < 13 && !u.foe) { s.attack(u, t); s.skill(u); } }
      else if (shoots(u.kind)) { if (k < 34 && !u.rest) s.skill(u); }
      else if (u.kind === 'cav') {
        const prey = foes.filter((f) => f.contact > 0.2 && f.side === 1 && !(f.kind === 'yari' && f.contact < 0.3)).concat(foes.filter((f) => shoots(f.kind) && s.time > 40));
        if ((!u.foe || u.foe.state !== 'ok') && prey.length) { s.attack(u, near(u, prey)); s.skill(u); }
      } else if (u.kind === 'general') {
        if (!u.rest && (s.units.some((v) => v.side === 0 && v.state === 'rout') || mine.some((v) => v.morale < 22))) s.skill(u);
        else if (mine.length <= 3 && !u.foe) s.attack(u, t);
      }
    }
  },
};
for (const world of worlds) for (const [name, play] of Object.entries(players)) {
  if (only && !name.startsWith(only)) continue;
  let won = 0, secs = 0, left = 0, foesLeft = 0, long = 0, worst = 0;
  for (let i = 0; i < n; i++) {
    const s = new Sim(YOURS, THEIRS[world], i + 1), c = new Captain(s, 1);
    s.deploy = false;
    let t = 0;
    while (s.winner === null && s.time < 600) {
      const a = performance.now(); s.step(1 / 30); worst = Math.max(worst, performance.now() - a);
      c.update(1 / 30); s.events.length = 0;
      if ((t += 1 / 30) > 0.5) { t = 0; const foes = s.standing(1), mine = s.standing(0); if (foes.length && mine.length) play(s, mine, foes); }
    }
    if (s.winner === 0) won++;
    if (s.winner === null) long++;
    secs += s.time; left += s.count(0); foesLeft += s.count(1);
  }
  console.log(`${world.padEnd(8)} ${name.padEnd(18)} wins ${String(Math.round((won / n) * 100)).padStart(3)}%   ${Math.round(secs / n)}s   your men left ${Math.round(left / n)}   theirs ${Math.round(foesLeft / n)}   never ended ${long}   slowest step ${worst.toFixed(1)}ms`);
}
