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
import { LINE, STEP, Sim, type Unit } from './sim.ts';
import { listen } from './touch.ts';
import { STATS } from './units.ts';
import { type Pt, clamp, dist, lerp } from './util.ts';

// Pixelify's 2 and 5 look alike when small, so its numbers come from Silkscreen
for (const [name, url, unicodeRange] of [['Pixelify', pixelFont, 'U+20-2B,U+2D-2F,U+3A-FFFF'], ['Pixelify', digitFont, 'U+2C,U+30-39'], ['Antique', antiqueFont, 'U+0-FFFF']]) { const f = new FontFace(name, `url(${url})`, { unicodeRange }); document.fonts.add(f); void f.load(); }
const camp = JAPAN, scene = $('#scene'), over = new Overlay($<HTMLCanvasElement>('#over'));
/** How slowly time goes while your finger draws. */
const SLOW = 0.12;
const FAST = 45; // pictures a second we'd like at least

type Mode = 'menu' | 'deploy' | 'fight' | 'over';
let mode: Mode = 'menu', paused = false, size = 1, seed = 1, sim: Sim, captain: Captain, fx: Fx, plan: Plan | null = null;
let id: LookId = camp.looks[0], look: Look | null = null, W = 1, H = 1, time = 1, rate = 1, owed = 0, finger: [number, number] | null = null, shown = false;
const looks: { gl?: GLLook; pixel?: PixelLook } = {};
/** What you've already done once, so the hints can stop. */
const did = { line: false, pull: false, attack: false, watch: false };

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
  if (sim) { hud.deal(sim); hud.update(sim, mode !== 'fight'); }
}

// ---- a battle from start to end
function set(): void {
  sim = new Sim(swell(camp.you, size), swell(camp.them, size), seed++); captain = new Captain(sim, 1); fx = new Fx(id === 'yokai' ? 'wisp' : 'petal');
  hud.picked.clear(); plan = null; owed = 0; rate = 1; shown = false; paused = false; hud.deal(sim); goal = null;
  hud.update(sim, true);
}
function to(next: Mode): void {
  mode = next; document.body.dataset.mode = mode; $('#menu').hidden = mode !== 'menu'; $('#end').hidden = true; $('#paused').hidden = !paused;
  if (mode === 'menu') { Object.assign(cam, { x: 0, y: -36, span: 46, tilt: 0 }); watching = true; led = false; document.body.dataset.view = 'watch'; }
  if (mode === 'deploy') { map = plain(); watching = true; watch(false); }
  if (mode === 'over') { watch(true); led = true; }
  hud.update(sim, mode !== 'fight'); tell();
}
function finish(): void {
  shown = true; const won = sim.winner === 0, mine = sim.units.filter((u) => u.side === 0), best = mine.reduce((a, b) => (b.kills > a.kills ? b : a)), min = Math.floor(sim.ended / 60), sec = String(Math.floor(sim.ended % 60)).padStart(2, '0');
  $('#end h2').textContent = won ? camp.words.won : camp.words.lost; $('#end').dataset.won = String(won);
  const beaten = heads(swell(camp.them, size)) - sim.units.reduce((n, u) => n + (u.side && u.state === 'ok' ? u.men.length : 0), 0);
  $('#told').replaceChildren(...[['Your men left', `${sim.units.reduce((n, u) => n + (u.side ? 0 : u.men.length), 0)} of ${mine.reduce((n, u) => n + u.total, 0)}`], ['Enemies killed or driven off', String(beaten)], ['Most kills', `${camp.unit[best.kind]}, ${best.kills}`], ['It took', `${min}:${sec}`]].map(([a, b]) => { const p = document.createElement('p'), s = document.createElement('b'); p.textContent = a; s.textContent = b; p.append(s); return p; }));
  $('#end').hidden = false;
}
function pause(on: boolean): void { if (mode !== 'fight' && mode !== 'deploy') return; paused = on; $('#paused').hidden = !on; $('#pace').textContent = `${LOOKS[id]} runs at ${Math.round(fps)} pictures a second here.`; }
/** One line of help until you've done the thing once. */
function tell(): void {
  let s = '';
  if (mode === 'deploy') s = !hud.picked.size && !did.line ? 'Slide along the cards to pick your men' : !did.line ? 'Draw a line on the field: they form up on it' : !did.pull ? 'Or pull a flag to where you want that unit' : 'Ready? The enemy waits for you';
  else if (mode === 'fight') s = !did.attack ? 'Pull a flag onto an enemy flag to attack' : !did.watch ? 'Tap Watch to see it from the field' : '';
  hud.hint(s);
}

// ---- orders
const mine = () => sim.standing(0), foes = () => sim.standing(1), deploying = () => mode === 'deploy';
const changed = () => { for (const u of hud.picked) if (u.state !== 'ok') hud.picked.delete(u); hud.update(sim, mode !== 'fight'); tell(); };
const hud = new Hud(camp, {
  pick: (u, on) => { if (u.state !== 'ok') return; if (on) hud.picked.add(u); else hud.picked.delete(u); changed(); },
  all: () => { for (const u of mine()) hud.picked.add(u); changed(); }, none: () => { hud.picked.clear(); changed(); },
  look: (u) => { if (u.men.length) goal = { x: u.cx, y: u.cy, span: Math.min(cam.span, 60) }; },
  // a spear wall is on for all of them or off for all of them
  skill: (k) => { const us = [...hud.picked].filter((u) => u.kind === k); if (STATS[k].skill.secs === 0) { const up = us.some((u) => !u.on); for (const u of us) if (!!u.on !== up) sim.skill(u); } else for (const u of us) sim.skill(u); changed(); },
  stop: () => { for (const u of hud.picked) sim.hold(u); changed(); }, begin: () => { sim.deploy = false; hud.picked.clear(); to('fight'); changed(); },
  watch: () => { did.watch = true; watch(true); changed(); },
});
const long = (p: Pt[]) => p.reduce((n, q, i) => n + (i ? dist(p[i - 1], q) : 0), 0);
const enemy = (x: number, y: number) => (deploying() ? null : over.flag(x, y, 1) ?? over.men(look!.pick(x, y), foes()));
function follow(x: number, y: number): void {
  if (!plan || !look) return;
  const p = inField(look.pick(x, y)), last = plan.path[plan.path.length - 1];
  if (deploying()) p.y = Math.min(p.y, LINE);
  if (last && dist(last, p) < 1.4) return;
  plan.path.push(p);
  if (plan.kind === 'line') { plan.spots = drawn([...hud.picked], plan.path, foes()); if (deploying()) for (const s of plan.spots) s.y = Math.min(s.y, LINE); } else plan.foe = enemy(x, y);
}
listen($('#over'), {
  begin(x, y) {
    if ((mode !== 'fight' && mode !== 'deploy') || !look || watching) return false;
    const u = over.flag(x, y, 0) ?? (hud.picked.size ? null : over.men(look.pick(x, y), mine()));
    if (u) plan = { kind: 'route', units: hud.picked.has(u) ? [...hud.picked] : [u], path: [], foe: null };
    else if (hud.picked.size) plan = { kind: 'line', path: [], spots: [] };
    else return false;
    finger = [x, y]; goal = null; return true;
  },
  draw(x, y) { finger = [x, y]; follow(x, y); },
  finish(ok) {
    const p = plan; plan = null; finger = null;
    if (!ok || !p || p.path.length < 2 || long(p.path) < 5) return;
    if (p.kind === 'line') { for (const s of p.spots) sim.go(s); did.line = true; }
    else {
      const way = p.path.slice(1), end = way[way.length - 1], straight = long(p.path) < 1.3 * dist(p.path[0], end);
      for (const { u, path } of routes(p.units, way)) { if (p.foe && straight) sim.attack(u, p.foe); else sim.follow(u, straight ? [path[path.length - 1]] : path, p.foe); }
      did.pull = true; if (p.foe) did.attack = true;
    }
    changed();
  },
  tap(x, y) {
    if ((mode !== 'fight' && mode !== 'deploy') || !look) return;
    if (watching) { const u = over.flag(x, y, 0) ?? over.men(look.pick(x, y), mine()); if (u) { hud.picked.add(u); watch(false, u); changed(); } return; }
    const foe = hud.picked.size ? over.flag(x, y, 1) : null, u = foe ? null : over.flag(x, y, 0) ?? over.men(look.pick(x, y), mine()), t = foe ?? (u ? null : hud.picked.size ? enemy(x, y) : null);
    if (t && !deploying()) { for (const v of hud.picked) sim.attack(v, t); did.attack = true; } else if (u) { if (hud.picked.has(u)) hud.picked.delete(u); else hud.picked.add(u); } else hud.picked.clear();
    changed();
  },
  move(x0, y0, x1, y1, zoom) {
    if (!look || mode === 'menu') return;
    led = false;
    const a = look.pick(x0, y0), b = look.pick(x1, y1), most = cam.span * 0.12; goal = null;
    cam.x += clamp(a.x - b.x, -most, most); cam.y += clamp(a.y - b.y, -most, most);
    if (zoom !== 1) { const was = cam.span; cam.span = clamp(was * zoom, closest(), widest()); const k = 1 - cam.span / was; cam.x += clamp((b.x - cam.x) * k, -most, most); cam.y += clamp((b.y - cam.y) * k, -most, most); }
    cam.x = clamp(cam.x, -52, 52); cam.y = clamp(cam.y, -92, 92);
  },
});

// ---- buttons
$('#menu h1').textContent = camp.words.title; $('#story').textContent = camp.words.story;
const wish = new URLSearchParams(location.search).get('look') as LookId | null;
hud.looks(wish && LOOKS[wish] && !camp.looks.includes(wish) ? [...camp.looks, wish] : camp.looks, id, show);
document.querySelectorAll<HTMLButtonElement>('#size button').forEach((b) => b.addEventListener('click', () => { size = +b.dataset.k!; document.querySelectorAll('#size button').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); set(); }));
$('#play').addEventListener('click', () => { set(); to('deploy'); });
$('#again').addEventListener('click', () => { set(); to('deploy'); });
$('#change').addEventListener('click', () => { set(); to('menu'); });
$('#quit').addEventListener('click', () => { set(); to('menu'); });
$('#pause').addEventListener('click', () => pause(!paused)); $('#resume').addEventListener('click', () => pause(false));
$('#orders').addEventListener('click', () => { watch(false); changed(); });
addEventListener('resize', resize);
addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); pause(!paused); } else if (e.key === 'a') { for (const u of mine()) hud.picked.add(u); changed(); } else if (e.key === 'Escape') { hud.picked.clear(); changed(); } else if (e.key === 'v' && mode === 'fight') { watch(!watching); changed(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

show(wish && LOOKS[wish] ? wish : id); set(); to('menu');

// ---- the clock
let last = performance.now(), count = 0, every = 1, fps = 60, slowFor = 0;
function frame(now: number): void {
  const real = (now - last) / 1000, dt = clamp(real, 0, 0.1); last = now; requestAnimationFrame(frame);
  if (document.hidden) return;
  if (real < 0.5) fps += (1 / Math.max(real, 0.004) - fps) * 0.03;
  // a phone that can't keep up gets a softer picture instead of a slower one
  if (looks.gl && look === looks.gl && look && count > 90 && fps < FAST && !looks.gl.plain) { if ((slowFor += dt) > 2.5) { if (looks.gl.sharp > 1.5) looks.gl.sharp -= 0.5; else looks.gl.plain = true; slowFor = 0; resize(); } } else slowFor = 0;
  if (!paused) time += dt;
  rate += ((paused ? 0 : plan && mode === 'fight' ? SLOW : 1) - rate) * Math.min(1, dt * 14);
  for (owed = Math.min(owed + dt * (paused ? 0 : rate), STEP * 4); owed >= STEP; owed -= STEP) { sim.step(STEP); if (mode === 'fight') captain.update(STEP); fx.update(sim, STEP); sim.events.length = 0; }
  if (mode === 'fight' && sim.winner !== null) { hud.picked.clear(); plan = null; to('over'); }
  if (mode === 'over' && !shown && sim.time - sim.ended > 3) finish();
  // a finger near the edge pulls the picture along
  if (plan && finger && !(plan.kind === 'route' && plan.foe)) { const [x, y] = finger, v = cam.span * 0.55 * dt, foot = $('#foot').getBoundingClientRect().top, ex = x < 34 ? -1 : x > W - 34 ? 1 : 0, ey = y < 84 ? 1 : y > foot - 26 ? -1 : 0; if (ex || ey) { cam.x = clamp(cam.x + ex * v, -52, 52); cam.y = clamp(cam.y + ey * v, -92, 92); follow(x, y); } }
  if (goal) { const k = 1 - Math.exp(-dt * 4.5); let far = 0; for (const [q, to_] of Object.entries(goal) as [keyof Cam, number][]) { cam[q] = lerp(cam[q], to_, k); far = Math.max(far, Math.abs(cam[q] - to_) * (q === 'tilt' ? 60 : 1)); } if (far < 0.05) { Object.assign(cam, goal); goal = null; } }
  else if (watching && led && !paused) lead(dt);
  if (count % every === 0) look?.draw(sim, fx, cam, time, clamp(owed / STEP, 0, 1));
  $('#over').style.opacity = mode === 'menu' ? '0' : '1';
  if (look) over.draw({ sim, cam, picked: hud.picked, plan, time, deploy: mode === 'deploy', watch: watching, clear: clear() });
  if (++count % 10 === 0) { for (const u of hud.picked) if (u.state !== 'ok') hud.picked.delete(u); hud.update(sim, mode !== 'fight'); }
}
requestAnimationFrame(frame);
/** A handle for tests. */
(window as unknown as { __game: unknown }).__game = { cam, hud, get sim() { return sim; }, get mode() { return mode; }, get plan() { return plan; }, get look() { return look; }, get id() { return id; }, get frames() { return count; }, get rate() { return rate; }, get paused() { return paused; }, get watching() { return watching; }, light() { if (looks.gl) { looks.gl.sharp = 0.35; looks.gl.plain = true; } every = 4; resize(); }, flag: (u: Unit) => over.where(u), skip(secs: number) { for (let i = 0; i < secs / STEP; i++) { sim.step(STEP); captain.update(STEP); fx.update(sim, STEP); sim.events.length = 0; } } };
