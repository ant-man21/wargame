// The battle on the page: which look draws it, what your fingers do, when it starts and ends.
import pixelFont from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2?inline';
import digitFont from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2?inline';
import antiqueFont from '@fontsource/zen-antique/files/zen-antique-latin-400-normal.woff2?inline';
import { heads, swell } from './armies.ts';
import { JAPAN, LOOKS, type LookId } from './campaign.ts';
import { Captain } from './captain.ts';
import { $, Hud } from './hud.ts';
import { GLLook, STYLES } from './looks/gl.ts';
import { Fx } from './looks/fx.ts';
import type { Cam, Look } from './looks/look.ts';
import { PixelLook } from './looks/pixel.ts';
import { drawn, inField, routes } from './orders.ts';
import { Overlay, type Plan } from './overlay.ts';
import { Record, called, names } from './record.ts';
import { LINE, STEP, Sim, type Told, type Unit } from './sim.ts';
import { listen } from './touch.ts';
import { STATS } from './units.ts';
import { type Pt, clamp, dist, lerp } from './util.ts';

// Pixelify's 2 and 5 look alike when small, so its numbers come from Silkscreen
for (const [name, url, unicodeRange] of [['Pixelify', pixelFont, 'U+20-2B,U+2D-2F,U+3A-FFFF'], ['Pixelify', digitFont, 'U+2C,U+30-39'], ['Antique', antiqueFont, 'U+0-FFFF']]) { const f = new FontFace(name, `url(${url})`, { unicodeRange }); document.fonts.add(f); void f.load(); }
const camp = JAPAN, scene = $('#scene'), over = new Overlay($<HTMLCanvasElement>('#over'));
/** How slowly time goes while your finger draws, and while you have somebody picked. */
const SLOW = 0.12, THINK = 0.35;
/** A line or a pull shorter than this many metres was meant as a tap. Seconds you have to take an order back. */
const SMUDGE = 8, REGRET = 12;
const FAST = 45; // pictures a second we'd like at least

type Mode = 'menu' | 'deploy' | 'fight' | 'over';
let mode: Mode = 'menu', paused = false, size = 1, fair = true, seed = 1, sim: Sim, captain: Captain, fx: Fx, plan: Plan | null = null;
let id: LookId = camp.looks[0], look: Look | null = null, W = 1, H = 1, time = 1, rate = 1, owed = 0, finger: [number, number] | null = null, shown = false;
const looks: { gl?: GLLook; pixel?: PixelLook } = {};
/** What you've already done once, so the hints can stop. */
const did = { line: false, attack: false, watch: false };
const theirs = () => swell(fair ? camp.match : camp.them, size);
const notes = new Record(() => { $('#noted').hidden = !notes.works; kept(); });
const note = (text: string) => notes.add(sim, text);
const kept = () => { $('#kept').hidden = !window.claude; $('#kept').textContent = notes.works ? 'Saved for Claude to look at.' : 'This battle could not be saved for Claude.'; };

// ---- camera. Two views: orders from straight above, and watching from down on the field
/** Points at the top and the bottom that the buttons cover in the orders view. */
const clear = (): [number, number] => [H > 480 ? 62 : 50, H > 480 ? 128 : 66];
const widest = () => (H > W ? 122 : 134), closest = () => (id === 'pixel' ? 33 : watching ? 11 : 24);
const plain = (): Cam => { // your army just above the buttons, and as much of the field as fits
  const span = H > W ? 104 : 116, m = span / Math.min(W, H); return { x: 0, y: id === 'pixel' ? -22 : -79 + (H / 2 - clear()[1]) * m, span, tilt: id === 'pixel' ? 0 : 1 };
};
const cam: Cam = { x: 0, y: -36, span: 46, tilt: 0 }; let goal: Partial<Cam> | null = null, watching = true, map: Cam = { ...cam };
/** While you watch, the camera looks for the fighting by itself until you move it. */
let led = true, scene_: Unit | null = null, since = 0;
function watch(on: boolean, at?: Unit): void {
  if (on === watching && !at) return;
  if (on) { map = { ...cam, ...goal }; led = true; scene_ = null; since = 9; hud.picked.clear(); goal = null; }
  else goal = { ...map, ...(at ? { x: clamp(at.cx, -40, 40), y: at.cy, span: Math.min(map.span, 84) } : {}) };
  watching = on; document.body.dataset.view = on ? 'watch' : 'orders'; if (id === 'pixel') cam.tilt = 0;
}
function lead(dt: number): void {
  const heat = (u: Unit) => u.contact * u.men.length * (u.side ? 0.8 : 1), up = sim.units.filter((u) => u.state === 'ok' && u.men.length), won = sim.winner !== null;
  if ((since += dt) > 8 || !scene_ || scene_.state !== 'ok' || !scene_.men.length) {
    const next = [...up].sort((a, b) => heat(b) - heat(a))[0]; if (!next) return;
    scene_ = heat(next) > 3 || won ? next : up.filter((u) => u.side === 0).sort((a, b) => a.near - b.near)[0] ?? next; since = 0;
  }
  const u = scene_, foe = up.filter((v) => v.side !== u.side).sort((a, b) => Math.hypot(a.cx - u.cx, a.cy - u.cy) - Math.hypot(b.cx - u.cx, b.cy - u.cy))[0], close = foe && Math.hypot(foe.cx - u.cx, foe.cy - u.cy) < 40, k = 1 - Math.exp(-dt * 1.7);
  const wide = (close || won ? 23 : 36) * (size > 1 ? 1.25 : 1);
  cam.x = lerp(cam.x, close ? (u.cx + foe.cx) / 2 : u.cx, k); cam.y = lerp(cam.y, (close ? (u.cy + foe.cy) / 2 : u.cy) - 2, k); cam.span = Math.exp(lerp(Math.log(cam.span), Math.log(wide), k)); cam.tilt = lerp(cam.tilt, 0, 1 - Math.exp(-dt * 3));
}
function resize(): void { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 3); over.resize(W, H, d); look?.resize(W, H, d); }

function show(next: LookId): void {
  id = next; document.body.dataset.look = id; let ok = true;
  try {
    if (id === 'pixel') look = looks.pixel ??= new PixelLook();
    else { const g = (looks.gl ??= new GLLook(STYLES.print)); g.st = STYLES[id]; g.cast = ['samurai', id === 'yokai' ? 'bones' : 'samurai']; look = g; }
  } catch (e) { console.error(e); ok = false; look = null; }
  $('#sorry').hidden = ok;
  scene.replaceChildren(...(look ? [look.canvas] : [])); over.id = hud.id = id; if (look) over.look = look;
  resize(); cam.span = clamp(cam.span, closest(), widest());
  document.querySelectorAll<HTMLButtonElement>('#looks button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  if (sim) { hud.deal(sim); refresh(); }
}

// ---- a battle from start to end
function set(): void {
  if (mode === 'fight') { note('left'); notes.save(); }
  sim = new Sim(swell(camp.you, size), theirs(), seed++); undo = []; captain = new Captain(sim, 1); fx = new Fx(id === 'yokai' ? 'wisp' : 'petal');
  hud.picked.clear(); plan = null; owed = 0; rate = 1; shown = false; paused = false; hud.deal(sim); goal = null;
  refresh();
}
function to(next: Mode): void {
  mode = next; document.body.dataset.mode = mode; $('#menu').hidden = mode !== 'menu'; $('#end').hidden = true; $('#paused').hidden = !paused;
  if (mode === 'menu') { Object.assign(cam, { x: 0, y: -36, span: 46, tilt: 0 }); watching = true; led = false; document.body.dataset.view = 'watch'; }
  if (mode === 'deploy') { map = plain(); watching = true; watch(false); notes.start({ men: size * 500, odds: fair ? 'even' : 'outnumbered', seed: seed - 1, screen: `${W}x${H}` }); }
  if (mode === 'over') { watch(true); led = true; }
  refresh(); tell();
}
function finish(): void {
  shown = true; const won = sim.winner === 0, mine = sim.units.filter((u) => u.side === 0), best = mine.reduce((a, b) => (b.kills > a.kills ? b : a)), min = Math.floor(sim.ended / 60), sec = String(Math.floor(sim.ended % 60)).padStart(2, '0');
  $('#end h2').textContent = won ? camp.words.won : camp.words.lost; $('#end').dataset.won = String(won);
  const beaten = heads(theirs()) - sim.units.reduce((n, u) => n + (u.side && u.state === 'ok' ? u.men.length : 0), 0);
  $('#told').replaceChildren(...[['Your men left', `${sim.units.reduce((n, u) => n + (u.side ? 0 : u.men.length), 0)} of ${mine.reduce((n, u) => n + u.total, 0)}`], ['Enemies killed or driven off', String(beaten)], ['Most kills', `${camp.unit[best.kind]}, ${best.kills}`], ['It took', `${min}:${sec}`]].map(([a, b]) => { const p = document.createElement('p'), s = document.createElement('b'); p.textContent = a; s.textContent = b; p.append(s); return p; }));
  $('#end').hidden = false; kept();
}
function pause(on: boolean): void { if (mode !== 'fight' && mode !== 'deploy') return; if (on !== paused) { note(on ? `pause ${Math.round(fps)}fps` : 'go on'); if (on) notes.save(); }
  paused = on; $('#paused').hidden = !on; $('#pace').textContent = `${LOOKS[id]} runs at ${Math.round(fps)} pictures a second here.`; }
/** One line of help until you've done the thing once. */
function tell(): void {
  let s = ''; const has = hud.picked.size > 0;
  if (mode === 'deploy') s = !did.line ? (has ? 'Draw a line on the field: they form up on it' : 'Slide along the cards to pick your men') : 'Ready? The enemy waits for you';
  else if (mode === 'fight') s = plan ? 'Slide back down here to cancel' : !did.attack ? (has ? 'Now tap an enemy, or where to go' : 'Tap one of your units') : !did.watch && !has ? 'Tap Watch to see it from the field' : '';
  hud.hint(s);
}

// ---- orders. Giving one lets go of the men, so the next touch can't upset it, and for a while it can be taken back
let undo: { was: [Unit, Told][]; at: number }[] = [], clock = 0;
const refresh = () => hud.update(sim, mode !== 'fight', undo.length > 0 && (mode === 'deploy' || (mode === 'fight' && clock - undo[undo.length - 1].at < REGRET)));
const mine = () => sim.standing(0), foes = () => sim.standing(1), deploying = () => mode === 'deploy';
const changed = () => { for (const u of hud.picked) if (u.state !== 'ok') hud.picked.delete(u); refresh(); tell(); };
function order(units: Unit[], text: string, give: () => void): void {
  const was = units.map((u): [Unit, Told] => [u, sim.told(u)]); give(); undo.push({ was, at: clock }); if (undo.length > 5) undo.shift();
  note(`${text} ${names(units)}`); hud.picked.clear(); changed();
}
const none = (text: string) => { if (hud.picked.size) note(`${text} ${names(hud.picked)}`); hud.picked.clear(); changed(); };
const hud = new Hud(camp, {
  pick: (u, on) => { if (u.state !== 'ok') return; if (on) hud.picked.add(u); else hud.picked.delete(u); note(`card ${on ? 'pick' : 'drop'} ${called(u)}`); changed(); },
  all: () => { for (const u of mine()) hud.picked.add(u); note('pick everyone'); changed(); }, none: () => none('deselect'),
  look: (u) => { if (u.men.length) goal = { x: u.cx, y: u.cy, span: Math.min(cam.span, 60) }; },
  // a spear wall is on for all of them or off for all of them
  skill: (k) => { const us = [...hud.picked].filter((u) => u.kind === k); if (STATS[k].skill.secs === 0) { const up = us.some((u) => !u.on); for (const u of us) if (!!u.on !== up) sim.skill(u); } else if (!us.map((u) => sim.skill(u)).some(Boolean)) { note(`skill not ready ${k}`); return; } note(`skill ${k} ${names(us)}`); hud.picked.clear(); changed(); },
  stop: () => order([...hud.picked], 'halt', () => { for (const u of hud.picked) sim.hold(u); }), begin: () => { sim.deploy = false; hud.picked.clear(); undo = []; note('begin'); to('fight'); changed(); },
  watch: () => { did.watch = true; note('watch'); watch(true); changed(); },
  undo: () => { const last = undo.pop(); if (!last) return; for (const [u, was] of last.was) sim.untell(u, was); if (undo.length) undo[undo.length - 1].at = clock; note(`undo ${names(last.was.map(([u]) => u))}`); changed(); },
});
const long = (p: Pt[]) => p.reduce((n, q, i) => n + (i ? dist(p[i - 1], q) : 0), 0);
const enemy = (x: number, y: number) => (deploying() ? null : over.flag(x, y, 1) ?? over.men(look!.pick(x, y), foes()));
/** The unit you meant: the nearer flag, then your men, then theirs. Theirs only count once you have somebody to send. */
function under(x: number, y: number): Unit | null {
  const war = hud.picked.size > 0 && !deploying(), a = over.flag(x, y, 0), b = war ? over.flag(x, y, 1) : null, p = look!.pick(x, y);
  return (a && b ? (over.off(b, x, y) < over.off(a, x, y) ? b : a) : a ?? b) ?? over.men(p, mine()) ?? (war ? over.men(p, foes(), 5) : null);
}
let tapped = -9, moved = -9;
function tap(x: number, y: number): void {
  if ((mode !== 'fight' && mode !== 'deploy') || !look) return;
  const at = `${Math.round(x)},${Math.round(y)}`;
  if (watching) { const u = over.flag(x, y, 0) ?? over.men(look.pick(x, y), mine()); if (u) { note(`tap ${at} from watching, pick ${called(u)}`); hud.picked.add(u); watch(false, u); changed(); } return; }
  const u = under(x, y);
  if (u?.side) { did.attack = true; order([...hud.picked], `tap ${at} attack ${called(u)} with`, () => { for (const v of hud.picked) sim.attack(v, u); }); }
  else if (u) { const had = hud.picked.has(u); if (had) hud.picked.delete(u); else hud.picked.add(u); note(`tap ${at} ${had ? 'drop' : 'pick'} ${called(u)}`); changed(); }
  else if (hud.picked.size) { const us = [...hud.picked], to_ = inField(look.pick(x, y)); order(us, `tap ${at} go`, () => { for (const { u: v, path } of routes(us, [to_])) sim.follow(v, path, null); }); }
  else {
    // twice on open ground: closer, or back to the whole field
    const twice = clock - tapped < 0.35, p = look.pick(x, y); tapped = twice ? -9 : clock;
    if (twice) { const all = plain(); goal = cam.span > 70 ? { x: clamp(p.x, -52, 52), y: clamp(p.y, -92, 92), span: 50 } : { x: all.x, y: all.y, span: all.span }; note('double tap zoom'); }
    else note(`tap ${at} on nothing`);
  }
}
function follow(x: number, y: number): void {
  if (!plan || !look) return;
  const p = inField(look.pick(x, y)), last = plan.path[plan.path.length - 1];
  if (deploying()) p.y = Math.min(p.y, LINE);
  if (last && dist(last, p) < 1.4) return;
  plan.path.push(p);
  if (plan.kind === 'line') { plan.spots = drawn([...hud.picked], plan.path, foes()); if (deploying()) for (const s of plan.spots) s.y = Math.min(s.y, LINE); } else plan.foe = enemy(x, y);
}
let down: [number, number] = [0, 0], zoomed = false;
listen($('#over'), {
  begin(x, y) {
    if ((mode !== 'fight' && mode !== 'deploy') || !look || watching) return false;
    // only a flag can be pulled: dragging from your men moves the map. With somebody picked, other units' flags don't get in the way
    const u = over.flag(x, y, 0), has = hud.picked.size > 0;
    if (u && (!has || hud.picked.has(u))) plan = { kind: 'route', units: has ? [...hud.picked] : [u], path: [], foe: null };
    else if (has) plan = { kind: 'line', path: [], spots: [] };
    else return false;
    finger = down = [x, y]; goal = null; tell(); return true;
  },
  draw(x, y) { finger = [x, y]; follow(x, y); },
  finish(ok) {
    const p = plan, back = !!finger && finger[1] > $('#acts').getBoundingClientRect().top; plan = null; finger = null;
    const at = `from ${down.map(Math.round)}`;
    if (!p) return;
    if (!ok || back) { note(`${p.kind} ${at} cancelled ${back ? 'by sliding back' : 'by a second finger'}`); tell(); return; }
    if (p.path.length < 2 || long(p.path) < SMUDGE) { note(`${p.kind} ${at} too short, taken as a tap`); tap(...down); tell(); return; }
    if (p.kind === 'line') { did.line = true; order(p.spots.map((s) => s.u), `line ${at} ${long(p.path).toFixed(0)}m`, () => { for (const s of p.spots) sim.go(s); }); }
    else {
      const way = p.path.slice(1), end = way[way.length - 1], straight = long(p.path) < 1.3 * dist(p.path[0], end), foe = p.foe; if (foe) did.attack = true;
      order(p.units, `pull ${at} ${long(p.path).toFixed(0)}m${foe ? ` attack ${called(foe)}` : ''}`, () => { for (const { u, path } of routes(p.units, way)) { if (foe && straight) sim.attack(u, foe); else sim.follow(u, straight ? [path[path.length - 1]] : path, foe); } });
    }
  },
  tap,
  move(x0, y0, x1, y1, zoom) {
    if (!look || mode === 'menu') return;
    led = false; if (clock - moved > 0.6 || zoom !== 1 !== zoomed) { zoomed = zoom !== 1; note(zoomed ? 'zoom' : `move the ${watching ? 'camera' : 'map'}`); } moved = clock;
    const a = look.pick(x0, y0), b = look.pick(x1, y1), most = cam.span * 0.12; goal = null;
    cam.x += clamp(a.x - b.x, -most, most); cam.y += clamp(a.y - b.y, -most, most);
    if (zoom !== 1) { const was = cam.span; cam.span = clamp(was * zoom, closest(), widest()); const k = 1 - cam.span / was; cam.x += clamp((b.x - cam.x) * k, -most, most); cam.y += clamp((b.y - cam.y) * k, -most, most); }
    cam.x = clamp(cam.x, -52, 52); cam.y = clamp(cam.y, -92, 92);
  },
});

// ---- buttons
$('#menu h1').textContent = camp.words.title; const story = () => { $('#story').textContent = fair ? camp.words.fair : camp.words.story; }; story();
const wish = new URLSearchParams(location.search).get('look') as LookId | null;
hud.looks(wish && LOOKS[wish] && !camp.looks.includes(wish) ? [...camp.looks, wish] : camp.looks, id, show);
document.querySelectorAll<HTMLButtonElement>('#size button').forEach((b) => b.addEventListener('click', () => { size = +b.dataset.k!; document.querySelectorAll('#size button').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); set(); }));
document.querySelectorAll<HTMLButtonElement>('#fair button').forEach((b) => b.addEventListener('click', () => { fair = b.dataset.fair === '1'; document.querySelectorAll('#fair button').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); story(); set(); }));
$('#play').addEventListener('click', () => { set(); to('deploy'); });
$('#again').addEventListener('click', () => { set(); to('deploy'); });
$('#change').addEventListener('click', () => { set(); to('menu'); });
$('#quit').addEventListener('click', () => { set(); to('menu'); });
$('#pause').addEventListener('click', () => pause(!paused)); $('#resume').addEventListener('click', () => pause(false));
$('#orders').addEventListener('click', () => { note('orders'); watch(false); changed(); });
addEventListener('resize', resize);
addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); pause(!paused); } else if (e.key === 'a') { for (const u of mine()) hud.picked.add(u); changed(); } else if (e.key === 'Escape') none('deselect'); else if (e.key === 'v' && mode === 'fight') { watch(!watching); changed(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

show(wish && LOOKS[wish] ? wish : id); set(); to('menu');

// ---- the clock
/** Keeps the picture smooth. A phone that can't keep up gets a softer one instead of a slower one. But phones saving power
 *  stop at 30 whatever we draw, so first we find out whether a plain picture is any faster. If not, it stays sharp. */
const speed = { n: 0, t: 0, best: 0, was: 0, probe: false, known: false };
function steady(real: number): void {
  const g = looks.gl; if (!g || look !== g || count < 60 || every > 1 || real > 0.5) return;
  speed.n++; if ((speed.t += real) < 2) return;
  const now = speed.n / speed.t; speed.n = speed.t = 0; speed.best = Math.max(speed.best, now);
  if (speed.probe) { speed.probe = false; speed.known = true; g.sharp = 3; g.plain = false; note(`picture ${speed.was.toFixed(0)} a second, plain ${now.toFixed(0)}`); }
  else if (now >= FAST) return;
  else if (!speed.known) { speed.probe = true; speed.was = now; g.sharp = 1.25; g.plain = true; }
  else if (now < speed.best * 0.8) { if (g.sharp > 1.5) g.sharp -= 0.5; else if (!g.plain) g.plain = true; else return; note(`picture softer ${g.sharp}${g.plain ? ' plain' : ''} at ${now.toFixed(0)} a second`); }
  else return;
  resize();
}
let last = performance.now(), count = 0, every = 1, fps = 60, work = 0;
function frame(now: number): void {
  const real = (now - last) / 1000, dt = clamp(real, 0, 0.1); last = now; requestAnimationFrame(frame);
  if (document.hidden) return;
  if (real < 0.5) fps += (1 / Math.max(real, 0.004) - fps) * 0.03;
  steady(real);
  clock += dt; if (!paused) time += dt;
  rate += ((paused ? 0 : mode !== 'fight' ? 1 : plan ? SLOW : hud.picked.size ? THINK : 1) - rate) * Math.min(1, dt * 14);
  for (owed = Math.min(owed + dt * (paused ? 0 : rate), STEP * 4); owed >= STEP; owed -= STEP) { sim.step(STEP); if (mode === 'fight') captain.update(STEP); fx.update(sim, STEP); sim.events.length = 0; }
  if (mode === 'fight') notes.look(sim, fps, work);
  if (mode === 'fight' && sim.winner !== null) { note(sim.winner ? 'lost' : 'won'); notes.save(sim.winner ? 'lost' : 'won'); hud.picked.clear(); plan = null; to('over'); }
  if (mode === 'over' && !shown && sim.time - sim.ended > 3) finish();
  // a finger near the edge pulls the picture along
  if (plan && finger && !(plan.kind === 'route' && plan.foe)) { const [x, y] = finger, v = cam.span * 0.55 * dt, foot = $('#foot').getBoundingClientRect().top, ex = x < 34 ? -1 : x > W - 34 ? 1 : 0, ey = y < 84 ? 1 : y > foot - 26 ? -1 : 0; if (ex || ey) { cam.x = clamp(cam.x + ex * v, -52, 52); cam.y = clamp(cam.y + ey * v, -92, 92); follow(x, y); } }
  if (goal) { const k = 1 - Math.exp(-dt * 4.5); let far = 0; for (const [q, to_] of Object.entries(goal) as [keyof Cam, number][]) { cam[q] = lerp(cam[q], to_, k); far = Math.max(far, Math.abs(cam[q] - to_) * (q === 'tilt' ? 60 : 1)); } if (far < 0.05) { Object.assign(cam, goal); goal = null; } }
  else if (watching && led && !paused) lead(dt);
  if (count % every === 0) look?.draw(sim, fx, cam, time, clamp(owed / STEP, 0, 1));
  $('#over').style.opacity = mode === 'menu' ? '0' : '1';
  if (look) over.draw({ sim, cam, picked: hud.picked, plan, time, deploy: mode === 'deploy', watch: watching, clear: clear() });
  if (++count % 10 === 0) { for (const u of hud.picked) if (u.state !== 'ok') hud.picked.delete(u); refresh(); }
  work += (performance.now() - now - work) * 0.05;
}
requestAnimationFrame(frame);
/** A handle for tests. */
(window as unknown as { __game: unknown }).__game = { cam, hud, notes, get sim() { return sim; }, get mode() { return mode; }, get plan() { return plan; }, get look() { return look; }, get id() { return id; }, get frames() { return count; }, get rate() { return rate; }, get paused() { return paused; }, get watching() { return watching; }, light() { if (looks.gl) { looks.gl.sharp = 0.35; looks.gl.plain = true; } every = 4; resize(); }, flag: (u: Unit) => over.where(u), skip(secs: number) { for (let i = 0; i < secs / STEP; i++) { sim.step(STEP); captain.update(STEP); fx.update(sim, STEP); sim.events.length = 0; } } };
