// The battle on the page: which look draws it, what your fingers do, when it starts and ends.
import pixelFont from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2?inline';
import digitFont from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2?inline';
import antiqueFont from '@fontsource/zen-antique/files/zen-antique-latin-400-normal.woff2?inline';
import { BATTLES, battle } from './battles.ts';
import { Camp, type Page, since as different, tonight, view } from './camp.ts';
import { JAPAN, LOOKS, type LookId } from './campaign.ts';
import { Captain, type Knows } from './captain.ts';
import { $, Hud } from './hud.ts';
import { GLLook, STYLES } from './looks/gl.ts';
import { Fx } from './looks/fx.ts';
import type { Cam, Look } from './looks/look.ts';
import { PixelLook } from './looks/pixel.ts';
import { dress } from './looks/paper.ts';
import { type Cover, Scene } from './looks/scene.ts';
import { Stage } from './looks/stage.ts';
import { Vista } from './looks/vista.ts';
import { drawn, inField, routes } from './orders.ts';
import { Overlay, type Plan } from './overlay.ts';
import { Record, called, names } from './record.ts';
import type { PlaceId } from './places.ts';
import { Column } from './raid.ts';
import { type Party, type Run, ARMIES, OFFERS, choose, marching, parties, raid, raided, ways, type Squad, answer, begin, brief, field, first, knows, men, mend, next as nextUp, prize, roll, single, stop, won, wounded } from './run.ts';
import { STEP, type Sim, type Told, type Unit } from './sim.ts';
import { epilogue, story } from './stories.ts';
import { type Sky, land } from './land.ts';
import { listen } from './touch.ts';
import type { Trick } from './units.ts';
import { type Pt, clamp, dist, lerp } from './util.ts';

// Pixelify's 2 and 5 look alike when small, so its numbers come from Silkscreen
for (const [name, url, unicodeRange] of [['Pixelify', pixelFont, 'U+20-2B,U+2D-2F,U+3A-FFFF'], ['Pixelify', digitFont, 'U+2C,U+30-39'], ['Antique', antiqueFont, 'U+0-FFFF']]) { const f = new FontFace(name, `url(${url})`, { unicodeRange }); document.fonts.add(f); void f.load().then(() => paint()); }
const camp = JAPAN, scene = $('#scene'), over = new Overlay($<HTMLCanvasElement>('#over'));
/** How slowly time goes while your finger draws, and while you have somebody picked. */
const SLOW = 0.12, THINK = 0.35;
/** A line or a pull shorter than this many metres was meant as a tap. Seconds you have to take an order back. */
const SMUDGE = 8, REGRET = 12;
const FAST = 45; // pictures a second we'd like at least

type Mode = 'menu' | 'tale' | 'camp' | 'road' | 'deploy' | 'fight' | 'over';
let mode: Mode = 'menu', paused = false, size = 1, fair = true, style = 'anvil', sim: Sim, captain: Captain | Column, fx: Fx, plan: Plan | null = null;
let id: LookId = camp.looks[0], look: Look | null = null, W = 1, H = 1, time = 1, rate = 1, owed = 0, finger: [number, number] | null = null, shown = false;
const looks: { gl?: GLLook; pixel?: PixelLook } = {};
/** What you've already done once, so the hints can stop. */
const did = { line: false, attack: false, watch: false };
/** The run you're on, kept on this phone between visits. `solo` is a battle by itself, and `go` how often you've tried this one. */
/** The skirmish you're out on, the evening before a battle. */
let out: Party | null = null;
let run: Run | null = null, solo: { id: PlaceId; seed: number; army: Squad[]; sky?: Sky; mind?: Knows } | null = null, go = 0, where: PlaceId = 'meadow';
const SAVED = 'wargame.run';
const keep = () => { try { if (run) localStorage.setItem(SAVED, JSON.stringify(run)); else localStorage.removeItem(SAVED); } catch { /* private window: it lasts as long as the page does */ } };
try { run = mend(JSON.parse(localStorage.getItem(SAVED) ?? 'null')); } catch { /* nothing saved, or not one of ours */ }
const EVENING = { id: 'march', name: 'The ambush', task: 'Kill as many as you can, then escape', brief: 'Karasu\u2019s army has to march past here. They don\u2019t know that you are hiding in the trees.', goal: () => ({ kind: 'raid' as const }) };
const fought = (): { id: string; name: string; task: string; brief: string; goal: () => { kind: string } } => (out ? EVENING : solo ? battle(solo.id) : nextUp(run!)), dice = () => 1 + Math.floor(Math.random() * 9000);
const notes = new Record(() => { $('#noted').hidden = !notes.works; kept(); });
const note = (text: string) => notes.add(sim, text);
const kept = () => { $('#kept').hidden = !window.claude; $('#kept').textContent = notes.works ? 'Claude can see how this battle went.' : 'This battle couldn\u2019t be saved for Claude.'; };

// ---- camera. Two views: orders from straight above, and watching from down on the field
/** Points at the top and the bottom that the buttons cover in the orders view. */
const clear = (): [number, number] => [(H > 480 ? 62 : 50) + (out ? 36 : 0), H > 480 ? 128 : 66];
const widest = () => (H > W ? 122 : 134), closest = () => (id === 'pixel' ? 33 : watching ? 11 : 24);
const plain = (): Cam => { if (out) return { x: 0, y: 2, span: H > W ? 112 : 124, tilt: id === 'pixel' ? 0 : 1 }; // your army just above the buttons, and as much of the field as fits
  const span = H > W ? 104 : 116, m = span / Math.min(W, H); const low = Math.min(-79, ...sim.units.filter((u) => u.side === 0).map((u) => u.cy - u.r - 2)); return { x: 0, y: id === 'pixel' ? -22 : low + (H / 2 - clear()[1]) * m, span, tilt: id === 'pixel' ? 0 : 1 };
};
/** The painted camp, behind the menu too, the view up the road, and the scenes in between. */
const painted = new Scene(), valley = new Vista(), stage = new Stage(), indoors = () => mode === 'menu' || mode === 'tale' || mode === 'camp' || mode === 'road', canvas_ = () => (mode === 'road' ? valley : mode === 'tale' ? stage : painted);
let page: Page | null = null;
function paint(): void {
  if (!indoors()) return;
  if (mode === 'tale') { const card = $('#tale .card2').getBoundingClientRect(), cover: Cover = H > W ? [clamp(H - card.top, 0, H * 0.62), 0, 0] : [0, clamp(W - card.left, 0, W * 0.6), 0]; stage.show(page!.set, W, H, devicePixelRatio || 1, cover); return; }
  if (mode === 'road') { const card = $('#way > .card2').getBoundingClientRect(); valley.show(view(run!, land.season), W, H, devicePixelRatio || 1, H > W ? [clamp(H - card.top, 0, H * 0.6), 0, 0] : [0, clamp(W - card.left, 0, W * 0.6), 0]); tent.stops(run!, valley.spots, H > W ? W : card.left); return; }
  const who = tonight(run ?? begin(3), land.season); const card = $(mode === 'camp' ? '#next' : '#menu > div').getBoundingClientRect(); painted.show(mode === 'menu' ? { ...who, guests: [], joined: null } : who, W, H, devicePixelRatio || 1, H > W ? [clamp(H - card.top, 0, H * 0.6), 0, 0] : [0, clamp(W - card.left, 0, W * 0.5), card.top < H * 0.4 ? 1 : 0]); if (mode === 'camp') tent.tags(painted, W); }
const hang = () => { const e = indoors() ? canvas_().box : look?.canvas; if (!e) scene.replaceChildren(); else if (scene.firstChild !== e) scene.replaceChildren(e); };
let intro = 0;
const cam: Cam = { x: 0, y: -36, span: 46, tilt: 0 }; let goal: Partial<Cam> | null = null, watching = true, map: Cam = { ...cam };
/** While you watch, the camera looks for the fighting by itself until you move it. */
let flags = 3; // picture points for each point on the page, for the flags and lines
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
function resize(): void { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 3); over.resize(W, H, Math.min(d, flags)); look?.resize(W, H, d); paint(); }

function show(next: LookId): void {
  id = next; document.body.dataset.look = id; let ok = true;
  try {
    if (id === 'pixel') look = looks.pixel ??= new PixelLook();
    else { const g = (looks.gl ??= new GLLook(STYLES.print)); g.st = STYLES[id]; g.cast = ['samurai', id === 'yokai' ? 'bones' : 'samurai']; look = g; }
  } catch (e) { console.error(e); ok = false; look = null; }
  $('#sorry').hidden = ok;
  hang(); over.id = hud.id = id; if (look) over.look = look;
  resize(); cam.span = clamp(cam.span, closest(), widest());
  document.querySelectorAll<HTMLButtonElement>('#looks button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  if (sim && (mode === 'fight' || mode === 'deploy')) { hud.deal(sim); refresh(); }
}

// ---- a battle from start to end
/** Whatever you're looking at starts afresh. */
function clean(): void { undo = []; fx = new Fx(id === 'yokai' ? 'wisp' : 'petal'); hud.picked.clear(); plan = null; owed = 0; rate = 1; shown = false; paused = false; goal = null; intro = 0; called_ = 0; hud.deal(sim); }
/** Both armies on the field. `same`: the map stays as it is, only your units have changed. */
function set(same = false): void {
  if (mode === 'fight') { note('left'); notes.save(); }
  if (out) { sim = raid(run!, out); captain = new Column(sim); clean(); refresh(); return; }
  sim = solo ? single(solo.id, solo.seed, size, fair, solo.army, same, solo.sky, solo.mind) : field(run!, go, same); captain = new Captain(sim, 1, solo ? solo.mind ?? {} : knows(run!)); clean(); refresh();
}
function to(next_: Mode): void {
  const was = mode; mode = next_; document.body.dataset.mode = mode; for (const [q, on] of [['#menu', mode === 'menu'], ['#way', mode === 'road'], ['#tale', mode === 'tale'], ['#pick', false], ['#end', false], ['#camp', mode === 'camp'], ['#title', false], ['#paused', paused]] as const) $(q).hidden = !on;
  if (mode === 'menu' || mode === 'camp') {
    if (was === 'fight') { note('left'); notes.save(); }
    solo = out = null; sim = field(run ?? begin(3)); clean(); watching = true; led = false; document.body.dataset.view = 'watch';
    if (mode === 'camp') tent.open(run!); else { $('#go').hidden = !run; $('#new').className = run ? 'plain' : 'big'; $('#new').textContent = run ? 'New run' : 'Start'; if (run) $('#go').textContent = `Continue: ${men(run)} men, ${run.step} won`; }
    paint();
  }
  if (mode === 'tale') { clean(); watching = true; led = false; document.body.dataset.view = 'watch'; if (page) tent.tale(page); paint(); }
  if (mode === 'road') { out = null; clean(); watching = true; led = false; document.body.dataset.view = 'watch'; tent.way(run!, sim = field(run!)); paint(); }
  hang();
  if (mode === 'deploy') {
    const b = fought(); map = plain(); watching = true; led = false; document.body.dataset.view = 'watch'; Object.assign(cam, { x: 6, y: land.line - 26, span: H > W ? 40 : 46, tilt: 0 }); goal = null; intro = 3.4; if (out) { const u = sim.units[0]; cam.x = u.x * 0.8; cam.y = u.y - 26; }
    $('#title small').textContent = b.task; $('#title h2').textContent = b.name; $('#title p').textContent = land.sky && land.sky !== 'clear' ? `${camp.sky[land.sky].day}: ${camp.sky[land.sky].then}.` : !solo && !out && run ? brief(run) : b.brief; $('#title').hidden = false;
    notes.start({ men: sim.count(0), foes: sim.count(1) + sim.later.reduce((n, m) => n + (m.men ?? 0), 0), place: b.id, goal: b.goal().kind, odds: solo ? (fair ? 'even' : 'outnumbered') : `run, ${out ? 'the evening before ' : ''}battle ${run!.step + 1}`, seed: solo ? solo.seed : run!.seed, go, army: roll(out ? sim.units.filter((u) => !u.side).map((u) => ({ kind: u.kind, men: u.total })) : solo ? solo.army : run!.army), took: solo ? '' : run!.took.join(' '), season: land.season, sky: land.sky ?? 'clear', ...(solo ? {} : { day: run!.day, host: run!.host, knows: Object.entries(knows(run!)).map(([t, k]) => `${t}${k.toFixed(1)}`).join(' '), hurt: wounded(run!) }), screen: `${W}x${H}` });
  }
  if (mode === 'over') { watch(true); led = true; }
  refresh(); tell();
}
/** The low look over your men's heads is over: up to the orders. */
function ready(): void { intro = 0; $('#title').hidden = true; watch(false); tell(); }
const row = (list: [string, string][]) => $('#told').replaceChildren(...list.map(([a, b]) => { const p = document.createElement('p'), s = document.createElement('b'); p.textContent = a; s.textContent = b; p.append(s); return p; }));
/** Back from the road: who fell, and what's left of what you'll meet. */
function returned(): void {
  shown = true; const got = raided(run!, sim), down = got.cut.reduce((a, n) => a + n, 0), sent = sim.units.reduce((n, u) => n + (u.side ? 0 : u.total), 0); keep(); $('#shout').hidden = true;
  $('#end h2').textContent = !down ? 'The enemy got past you' : down > got.lost * 2 ? (got.lost < 6 ? 'A perfect ambush' : 'A successful ambush') : down > got.lost ? 'They lost more than you' : 'The ambush failed'; $('#end').dataset.won = String(down > got.lost);
  $('#end .why').hidden = true; row([['Enemies stopped', String(down)], ['Men you lost', `${got.lost} of ${sent}`], [`Left for the battle`, `${(sim.goal as { all: number }).all - down} men`]]);
  $('#again').textContent = 'Back to the road'; $('#change').hidden = true; $('#end').hidden = false; kept();
}
/** The last page of the run you've just won. */
let closing = '';
function finish(): void {
  if (out) { returned(); return; }
  shown = true; const win = sim.winner === 0, mine = sim.units.filter((u) => u.side === 0), best = mine.reduce((a, b) => (b.kills > a.kills ? b : a)), min = Math.floor(sim.ended / 60), sec = String(Math.floor(sim.ended % 60)).padStart(2, '0');
  const left = mine.reduce((n, u) => n + u.men.length, 0), all = mine.reduce((n, u) => n + u.total, 0), dead = sim.units.reduce((n, u) => n + (u.side ? u.total - u.men.length : 0), 0);
  const list: [string, string][] = [['Men left', `${left} of ${all}`], ['Enemies killed', String(dead)], ['Most kills', `${camp.unit[best.kind]}, ${best.kills}`], ['Time', `${min}:${sec}`]];
  let title = win ? 'You won' : 'You lost', again = 'Fight again', other = 'Another battle';
  if (!solo && run) {
    if (win) {
      const got = prize(run, stop(run)); won(run, sim); go = 0; const last = run.step === run.rows.length;
      if (last) { title = camp.words.end; list.splice(0, list.length, ['Your army', `${men(run)} men`], ['Men you lost', String(run.lost)], ['Enemies killed', String(run.killed)], ['Days', String(run.day)]); closing = epilogue(run, camp.words.won); run = null; again = 'Continue'; other = ''; }
      else { list.splice(3, 1); list.push(['Your reward', got], ['Your army now', `${men(run)} men`], [`${camp.rival.name}\u2019s army now`, `${run.host.toLocaleString('en')} men`]); again = 'Continue'; other = ''; }
      keep();
    } else { again = 'Try again'; other = 'Give up this run'; }
  }
  $('#end h2').textContent = title; $('#end').dataset.won = String(win); $('#end .why').textContent = win ? (!solo && run ? `${wounded(run) ? `${wounded(run)} of your men are wounded and need a few days to recover. ` : ''}You are one battle closer to the castle.` : '') : !solo && run ? 'You can fight this battle again with the same army.' : ''; $('#end .why').hidden = !$('#end .why').textContent;
  row(list); $('#again').textContent = again; $('#change').textContent = other; $('#change').hidden = !other; $('#end').hidden = false; kept();
}
function pause(on: boolean): void { if ((mode !== 'fight' && mode !== 'deploy') || (on && intro > 0)) return; if (on !== paused) { note(on ? `pause ${Math.round(fps)}fps` : 'go on'); if (on) notes.save(); }
  paused = on; $('#paused').hidden = !on; $('#pace').textContent = `${LOOKS[id]} runs at ${Math.round(fps)} pictures a second here.`; }
/** What wins it, and how far along you are. */
function task(): void {
  const g = sim.goal, e = $('#task'); let s = '';
  if (mode === 'fight' && sim.winner === null) {
    if (g.kind === 'raid') { const t = Math.max(0, Math.ceil(g.secs - sim.time)), down = sim.units.reduce((n, u) => n + (u.side ? u.total - u.men.length : 0), 0); s = `${t ? `Night in ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : 'Too dark: fall back'}${down ? `, ${down} killed` : ''}`; }
    else if (g.kind === 'hold' || (g.kind === 'keep' && sim.taken < 0.2 && sim.time > 7)) { const t = Math.max(0, Math.ceil(g.secs - sim.time)); s = `${g.kind === 'hold' ? 'Dawn' : 'Help comes'} in ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
    else if (g.kind === 'keep' && sim.taken >= 0.2) s = `Drive them out: ${Math.ceil(g.lose - sim.taken)}`;
    else if (g.kind === 'take') s = sim.taken > 0.1 ? `Hold it: ${Math.ceil(g.secs - sim.taken)}` : fought().task;
    else if (sim.time < 7) s = fought().task;
  }
  if (e.textContent !== s) e.textContent = s; e.hidden = !s;
}
/** Said large, for a few seconds. */
let called_ = 0;
function shout(text: string): void { const e = $('#shout'); e.hidden = true; void e.offsetWidth; e.textContent = text; e.hidden = false; called_ = 3.6; note(`shout ${text}`); }
/** One line of help until you've done the thing once. */
function tell(): void {
  let s = ''; const has = hud.picked.size > 0; if (intro > 0) { hud.hint(''); return; }
  if (out && (mode === 'deploy' || mode === 'fight')) { s = plan ? 'Slide back down here to cancel' : mode === 'deploy' ? (has ? 'Tap the trees where they should hide' : 'The enemy comes from the north. Tap a unit to move it') : has ? 'Tap an enemy to attack, or a place to go' : !(captain as Column).alarm ? 'Your men stay hidden until you give an order' : 'Tap Fall back before they catch you'; hud.hint(s); return; }
  if (mode === 'deploy') s = !did.line ? (has ? 'Draw a line where they should stand' : 'Slide along the cards to pick units') : 'Tap Begin when you are ready';
  else if (mode === 'fight') s = plan ? 'Slide back down here to cancel' : !did.attack ? (has ? 'Tap an enemy to attack, or a place to go' : 'Tap one of your units') : !did.watch && !has ? 'Tap Watch to see it from the field' : '';
  hud.hint(s);
}

// ---- orders. Giving one lets go of the men, so the next touch can't upset it, and for a while it can be taken back
let undo: { was: [Unit, Told][]; at: number }[] = [], clock = 0;
const refresh = () => { hud.update(sim, mode !== 'fight', undo.length > 0 && (mode === 'deploy' || (mode === 'fight' && clock - undo[undo.length - 1].at < REGRET))); task(); };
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
  skill: (k) => { const us = [...hud.picked].filter((u) => u.kind === k); if (!us.map((u) => sim.skill(u)).some(Boolean)) { note(`skill not ready ${k}`); return; } note(`skill ${k} ${names(us)}`); hud.picked.clear(); changed(); },
  stop: () => order([...hud.picked], 'halt', () => { for (const u of hud.picked) sim.hold(u); }), begin: () => { sim.deploy = false; hud.picked.clear(); undo = []; note('begin'); to('fight'); changed(); },
  units: () => { note('units'); tent.army(solo ?? run!, () => { keep(); set(true); note(`army ${roll((solo ?? run!).army)}`); cam.tilt = id === 'pixel' ? 0 : 1; tell(); }); },
  watch: () => { did.watch = true; note('watch'); watch(true); changed(); },
  away: () => { const us = hud.picked.size ? [...hud.picked] : mine(); if (us.length) order(us, 'fall back', () => { for (const u of us) sim.leave(u); }); },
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
  if (intro > 0) { ready(); return; }
  if (mode === 'camp') { tent.touch(painted, x, y); return; }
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
  if (deploying()) p.y = Math.min(p.y, land.line);
  if (last && dist(last, p) < 1.4) return;
  plan.path.push(p);
  if (plan.kind === 'line') { plan.spots = drawn([...hud.picked], plan.path, foes()); if (deploying()) for (const s of plan.spots) s.y = Math.min(s.y, land.line); } else plan.foe = enemy(x, y);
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
    if (!look || indoors() || intro > 0) return;
    led = false; if (clock - moved > 0.6 || zoom !== 1 !== zoomed) { zoomed = zoom !== 1; note(zoomed ? 'zoom' : `move the ${watching ? 'camera' : 'map'}`); } moved = clock;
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
const tent = new Camp(camp, { march: () => { keep(); set(); to('deploy'); }, road: () => { keep(); to('road'); }, chose: (r) => { keep(); valley.go(r.rows[r.step].indexOf(stop(r))); return (sim = field(r)); }, back: () => to('camp'), leave: () => to('menu'), raid: (p) => { keep(); out = p; set(); to('deploy'); }, took: (r) => { keep(); tent.open(r); paint(); } });
const one = <T,>(box: string, read: (b: HTMLButtonElement) => T, put: (v: T) => void) => document.querySelectorAll<HTMLButtonElement>(`${box} button`).forEach((b) => b.addEventListener('click', () => { put(read(b)); document.querySelectorAll(`${box} button`).forEach((o) => o.setAttribute('aria-pressed', String(o === b))); }));
$('#places').replaceChildren(...BATTLES.map((q) => { const b = document.createElement('button'); b.textContent = q.name; b.dataset.id = q.id; b.setAttribute('aria-pressed', String(q.id === where)); return b; }));
one('#places', (b) => b.dataset.id as PlaceId, (v) => { where = v; }); one('#size', (b) => +b.dataset.k!, (v) => { size = v; }); one('#fair', (b) => b.dataset.fair === '1', (v) => { fair = v; });
$('#army').replaceChildren(...ARMIES.map((q) => { const b = document.createElement('button'); b.textContent = q.name; b.dataset.id = q.id; b.setAttribute('aria-pressed', String(q.id === style)); return b; })); one('#army', (b) => b.dataset.id!, (v) => { style = v; });
const alone = () => { solo = { id: where, seed: dice(), army: first(size, style) }; go = 0; set(); to('deploy'); }, setOut = () => turn({ set: 'start', title: camp.words.start[0], text: camp.words.start[1], can: [{ say: 'Gather an army', go: () => tent.styles((id_) => { run = begin(dice(), id_); go = 0; keep(); to('camp'); }) }] });
/** Turns to the next painted scene. The picture stays as it is if it's the same one. */
function turn(p: Page): void { const same = page?.set === p.set && mode === 'tale'; page = p; if (same) tent.tale(p); else to('tale'); }
/** On the way to camp something may happen. */
function onward(): void {
  if (run?.word) { const w = run.word, l = camp.rival.learns[w]; turn({ set: `rival.${w}`, small: 'At Hoshino Castle', title: l.title, text: l.text, can: [{ say: 'Continue', go: () => { run!.word = ''; keep(); onward(); } }] }); return; }
  const s = run && story(run.story ?? ''); if (!run || !s) { to('camp'); return; } const r = run;
  turn({ set: s.id, small: 'On the road', title: s.title, text: s.text, can: s.choices.map((c, i) => ({ say: c.say, hint: c.hint, no: !!c.ok && !c.ok(r), go: () => { const was = structuredClone(r), said = answer(r, i); keep(); turn({ set: s.id, title: s.title, text: said, got: different(was, r, camp.rival.name), can: [{ say: 'Make camp', go: () => to('camp') }] }); } })) });
}
const ending = (win: boolean) => turn({ set: win ? 'won' : 'lost', title: win ? camp.words.end : camp.words.lost, text: win ? closing || camp.words.won : camp.words.gone, can: [{ say: 'Start a new run', go: setOut }] });
$('#go').addEventListener('click', () => { go = 0; onward(); }); $('#back3').addEventListener('click', () => to('menu'));
$('#new').addEventListener('click', () => { const b = $('#new'); if (run && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Give up this run and start again?'; setTimeout(() => { b.dataset.sure = ''; if (mode === 'menu' && run) b.textContent = 'New run'; }, 3500); return; } b.dataset.sure = ''; setOut(); });
$('#one').addEventListener('click', () => { $('#menu').hidden = true; $('#pick').hidden = false; }); $('#back').addEventListener('click', () => { $('#menu').hidden = false; $('#pick').hidden = true; });
$('#play').addEventListener('click', alone);
$('#again').addEventListener('click', () => { if (out) to('road'); else if (solo) { go++; solo.seed++; set(); to('deploy'); } else if (!run) ending(true); else if (sim.winner === 0) onward(); else { go++; set(); to('deploy'); } });
$('#change').addEventListener('click', () => { const alone_ = !!solo; if (!solo && run && sim.winner !== 0) { run = null; keep(); ending(false); return; } to('menu'); if (alone_) $('#one').click(); });
$('#quit').addEventListener('click', () => { paused = false; if (out) { if (mode === 'fight') { note('left'); notes.save(); raided(run!, sim); keep(); } } else go++; to(solo ? 'menu' : 'road'); });
$('#pause').addEventListener('click', () => pause(!paused)); $('#resume').addEventListener('click', () => pause(false));
$('#orders').addEventListener('click', () => { note('orders'); watch(false); changed(); });
addEventListener('resize', resize);
addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); pause(!paused); } else if (e.key === 'a') { for (const u of mine()) hud.picked.add(u); changed(); } else if (e.key === 'Escape') none('deselect'); else if (e.key === 'v' && mode === 'fight') { watch(!watching); changed(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

dress(); sim = field(run ?? begin(3)); clean(); show(wish && LOOKS[wish] ? wish : id); to('menu');

// ---- the clock
/** Keeps the picture smooth. A phone that can't keep up gets a softer one instead of a slower one. But phones saving power
 *  stop at 30 whatever we draw, so first we find out whether a plain picture is any faster. If not, it stays sharp. */
const speed = { n: 0, t: 0, best: 0, was: 0, probe: false, known: false, done: false, back: null as null | { sharp: number; plain: boolean } };
function steady(real: number): void {
  const g = looks.gl; if (!g || look !== g || indoors() || count < 60 || every > 1 || real > 0.5) return;
  speed.n++; if ((speed.t += real) < 2) return;
  const now = speed.n / speed.t; speed.n = speed.t = 0; speed.best = Math.max(speed.best, now);
  if (speed.done) return;
  // a softer picture that's no faster was for nothing: sharp again, and leave it at that
  if (speed.back) { const { sharp, plain } = speed.back; speed.back = null; if (now < speed.was * 1.1) { g.sharp = sharp; g.plain = plain; speed.done = true; note(`picture stays at ${sharp}: softer gave ${now.toFixed(0)}, was ${speed.was.toFixed(0)}`); resize(); return; } }
  if (speed.probe) { speed.probe = false; speed.known = true; g.sharp = 3; g.plain = false; if (now < FAST) flags = 2; note(`picture ${speed.was.toFixed(0)} a second, plain ${now.toFixed(0)}`); }
  else if (now >= FAST) return;
  else if (!speed.known) { speed.probe = true; speed.was = now; g.sharp = 1.25; g.plain = true; }
  else if (now < speed.best * 0.8) { speed.was = now; speed.back = { sharp: g.sharp, plain: g.plain }; if (g.sharp > 1.5) g.sharp -= 0.5; else if (!g.plain) g.plain = true; else { speed.back = null; return; } note(`picture softer ${g.sharp}${g.plain ? ' plain' : ''} at ${now.toFixed(0)} a second`); }
  else return;
  resize();
}
let last = performance.now(), count = 0, every = 1, fps = 60, work = 0;
/** Things worth telling you about, from the last step. */
function hear(): void {
  for (const e of sim.events) if (e.t === 'alarm') { shout('The enemy has seen you!'); tell(); } else if (e.t === 'arrive' && out) { if (e.kind === 'horse') shout('Enemy cavalry!'); } else if (e.t === 'arrive' && e.kind) shout(`Enemy ${camp.unit[e.kind].toLowerCase()} from the ${Math.abs(e.x) > 45 ? (e.x < 0 ? 'west' : 'east') : 'north'}!`); else if (e.t === 'gate') shout('The gate is broken!'); else if (e.t === 'sally') shout('The enemy is coming out to attack!'); else if (e.t === 'back') shout('The enemy is falling back!'); else if (e.t === 'burnt') shout(e.side ? 'Their shields have burned!' : 'Your shields have burned!');
  sim.events.length = 0;
}
function frame(now: number): void {
  const real = (now - last) / 1000, dt = clamp(real, 0, 0.1); last = now; requestAnimationFrame(frame);
  if (document.hidden) return;
  if (real < 0.5) fps += (1 / Math.max(real, 0.004) - fps) * 0.03;
  steady(real);
  clock += dt; if (!paused) time += dt;
  rate += ((paused ? 0 : mode !== 'fight' ? 1 : plan ? SLOW : hud.picked.size ? THINK : 1) - rate) * Math.min(1, dt * 14);
  for (owed = Math.min(owed + dt * (paused ? 0 : rate), STEP * 4); owed >= STEP; owed -= STEP) { if (indoors()) continue; sim.step(STEP); if (mode === 'fight') captain.update(STEP); fx.update(sim, STEP); hear(); }
  if (mode === 'fight') notes.look(sim, fps, work);
  if (mode === 'fight' && sim.winner !== null) { note(sim.winner ? 'lost' : 'won'); notes.save(out ? 'evening' : sim.winner ? 'lost' : 'won'); hud.picked.clear(); plan = null; to('over'); }
  if (mode === 'over' && !shown && sim.time - sim.ended > 3) finish();
  if (called_ > 0 && (called_ -= dt) <= 0) $('#shout').hidden = true;
  if (intro > 0) { cam.x -= dt * 2.2; cam.y += dt * 1.6; if ((intro -= dt) <= 0) ready(); }
  // a finger going towards an edge pulls the picture along. One that starts there doesn't
  if (plan && finger && !(plan.kind === 'route' && plan.foe)) { const [x, y] = finger, v = cam.span * 0.55 * dt, foot = $('#foot').getBoundingClientRect().top, ex = x < Math.min(34, down[0] - 8) ? -1 : x > Math.max(W - 34, down[0] + 8) ? 1 : 0, ey = y < Math.min(84, down[1] - 8) ? 1 : y > Math.max(foot - 26, down[1] + 8) ? -1 : 0; if (y < foot && (ex || ey)) { cam.x = clamp(cam.x + ex * v, -52, 52); cam.y = clamp(cam.y + ey * v, -92, 92); follow(x, y); } }
  if (goal) { const k = 1 - Math.exp(-dt * 4.5); let far = 0; for (const [q, to_] of Object.entries(goal) as ['x' | 'y' | 'span' | 'tilt', number][]) { cam[q] = lerp(cam[q], to_, k); far = Math.max(far, Math.abs(cam[q] - to_) * (q === 'tilt' ? 60 : 1)); } if (far < 0.05) { Object.assign(cam, goal); goal = null; } }
  else if (watching && led && !paused) lead(dt);
  if (indoors()) { if (count % 2 === 0) canvas_().draw(time); } else if (count % every === 0) look?.draw(sim, fx, cam, time, clamp(owed / STEP, 0, 1));
  const bare = indoors() || intro > 0; $('#over').style.opacity = bare ? '0' : '1';
  if (look && !bare) over.draw({ sim, cam, picked: hud.picked, plan, time, deploy: mode === 'deploy', watch: watching, clear: clear() });
  if (++count % 10 === 0) { for (const u of hud.picked) if (u.state !== 'ok') hud.picked.delete(u); refresh(); }
  work += (performance.now() - now - work) * 0.05;
}
requestAnimationFrame(frame);
/** A handle for tests. */
(window as unknown as { __game: unknown }).__game = { cam, hud, notes, get sim() { return sim; }, get mode() { return mode; }, get plan() { return plan; }, get look() { return look; }, get id() { return id; }, get frames() { return count; }, get rate() { return rate; }, get paused() { return paused; }, get watching() { return watching; }, light() { if (looks.gl) { looks.gl.sharp = 0.35; looks.gl.plain = true; } every = 4; resize(); }, flag: (u: Unit) => over.where(u), /** Holds the camera there. */ aim(x: number, y: number, span: number, tilt: number) { goal = null; led = false; watching = tilt < 0.5; document.body.dataset.view = watching ? 'watch' : 'orders'; Object.assign(cam, { x, y, span, tilt }); }, /** The road where his army has to march by, `step` battles into a run. */ marching(step: number, seed = 5, how = 'anvil'): boolean { run = begin(seed, how); run.step = step; run.path = run.rows.slice(0, step).map(() => 0); run.offers = []; run.story = null; const w = ways(run!).find((i) => { choose(run!, i); return marching(run!); }); if (w === undefined) return false; keep(); to('road'); return true; }, party(i: number) { out = parties(run!)[i] ?? null; set(); to('deploy'); return !!out; }, /** The camp as it would be on any night. */ night(step: number, took: string[] = [], how = 'anvil') { run = begin(5, how); run.path = []; for (run.step = 0; run.step < step; run.step++) run.path.push(run.rows[run.step].indexOf(stop(run))); run.took = took; if (took.length) run.offers = []; to('camp'); }, guests(...ids: string[]) { run!.offers = ids; tent.open(run!); paint(); }, get run() { return run; }, /** Every offer there is. */ everybody: OFFERS.map((o) => o.id), /** Those who came to camp, and where to tap them. */ get visitors() { return painted.spots; }, get intro() { return intro; }, ready, /** Any battle on any map, for a look at it. */ visit(id_: PlaceId, s = 1, sky?: Sky, mind?: Knows) { where = id_; solo = { id: id_, seed: s, army: first(size, style), sky, mind }; set(); to('deploy'); ready(); }, style(v: string) { style = v; }, road() { to('road'); }, /** Changes the run as it stands, then shows the camp. */ fix(change: Partial<Run>) { Object.assign(run!, change); to('camp'); }, /** The scene where he finds out. */ rival(t: Trick) { run ??= begin(3); run.word = t; onward(); }, /** Any scene: a story by name, or start, won, lost. */ tale(id_: string) { if (id_ === 'start') setOut(); else if (id_ === 'won' || id_ === 'lost') ending(id_ === 'won'); else { run ??= begin(3); run.story = id_; onward(); } }, skip(secs: number) { for (let i = 0; i < secs / STEP; i++) { sim.step(STEP); captain.update(STEP); fx.update(sim, STEP); hear(); } } };
