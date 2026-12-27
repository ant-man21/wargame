// Art test: one battle that plays itself, in four looks. Tap a name to switch, pinch and drag to look around.
import pixelFont from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2?inline';
import antiqueFont from '@fontsource/zen-antique/files/zen-antique-latin-400-normal.woff2?inline';
import { Stage } from './stage.ts';
import { GLLook, STYLES } from './looks/gl.ts';
import { PixelLook } from './looks/pixel.ts';
import type { Cam, Look } from './looks/look.ts';
import { drawBits, drawIcon } from './icons.ts';
import { STATS } from './units.ts';
import { height } from './land.ts';
import { clamp, lerp } from './util.ts';
import type { Unit } from './sim.ts';

type Id = 'print' | 'diorama' | 'pixel' | 'yokai';
const IDS: Id[] = ['print', 'diorama', 'pixel', 'yokai'];
const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T;
for (const [name, url] of [['Pixelify', pixelFont], ['Antique', antiqueFont]]) { const f = new FontFace(name, `url(${url})`); document.fonts.add(f); void f.load(); }

const scene = $('#scene'), over = $<HTMLCanvasElement>('#over'), pen = over.getContext('2d')!, cards = $('#cards');
const stages: Partial<Record<'sengoku' | 'yokai', Stage>> = {}, looks: { gl?: GLLook; pixel?: PixelLook } = {};
let id: Id = 'print', stage: Stage, look: Look | null = null, near = false, W = 1, H = 1, time = 1;

/** Where the camera sits for each look: the whole field, or down among the men. */
const WIDE: Record<Id, Cam> = { print: { x: 0, y: 11, span: 66 }, diorama: { x: 0, y: 11, span: 66 }, pixel: { x: 2, y: 29, span: 66 }, yokai: { x: 0, y: 11, span: 66 } };
const CLOSE: Record<Id, Cam> = { print: { x: 5, y: 4, span: 17 }, diorama: { x: 5, y: 4, span: 17 }, pixel: { x: 0, y: 2, span: 33 }, yokai: { x: 5, y: 4, span: 17 } };
const cam: Cam = { ...WIDE.print }; let goal: Cam | null = null;

function size(): void {
  W = innerWidth; H = innerHeight;
  const d = Math.min(devicePixelRatio || 1, 3);
  over.width = W * d; over.height = H * d;
  look?.resize(W, H, d);
}
function show(next: Id): void {
  id = next; document.body.dataset.look = id;
  const world = id === 'yokai' ? 'yokai' : 'sengoku';
  stage = stages[world] ??= new Stage(world);
  let ok = true;
  try {
    if (id === 'pixel') look = looks.pixel ??= new PixelLook();
    else { const g = (looks.gl ??= new GLLook(STYLES.print)); g.st = STYLES[id]; look = g; }
  } catch (e) { console.error(e); ok = false; look = null; }
  $('#sorry').hidden = ok;
  scene.replaceChildren(...(look ? [look.canvas] : []));
  size();
  document.querySelectorAll<HTMLButtonElement>('#looks button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  Object.assign(cam, near ? CLOSE[id] : WIDE[id]); goal = null;
  deal();
}

// ---- flags over the units, and your cards along the bottom
const FACE: Record<Id, { you: string; them: string; paper: string; ink: string }> = {
  print: { you: '#2f5d8c', them: '#cf4630', paper: '#f7ecd0', ink: '#2b2433' }, diorama: { you: '#2756a6', them: '#b32a22', paper: '#fff4dc', ink: '#1c1a24' },
  pixel: { you: '#3f74dc', them: '#e0473c', paper: '#fff3dc', ink: '#1d1830' }, yokai: { you: '#2f6fc4', them: '#5a2f86', paper: '#e4f4ff', ink: '#0b1030' },
};
function flags(): void {
  const d = over.width / W; pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, W, H);
  if (!look || cam.span < 30 + (id === 'pixel' ? 6 : 0)) return;
  const f = FACE[id], up = id === 'pixel' ? 7.5 : 6.4;
  const list = stage.sim.units.filter((u) => u.state !== 'gone' && u.men.length).map((u) => ({ u, p: look!.project(u.cx, u.cy, height(u.cx, u.cy) + up) })).sort((a, b) => a.p[1] - b.p[1]);
  for (const { u, p: [x, y] } of list) {
    if (x < -20 || x > W + 20) continue;
    const c = u.side ? f.them : f.you, w = 22, h = 25, l = Math.round(x - w / 2), t = Math.round(y - h), k = clamp(u.men.length / u.total, 0, 1), gone = u.state === 'rout';
    pen.globalAlpha = gone ? 0.6 : 1;
    if (id === 'pixel') {
      pen.fillStyle = f.ink; pen.fillRect(l - 2, t - 2, w + 4, h + 4); pen.fillRect(l + 9, t + h, 4, 7);
      pen.fillStyle = gone ? '#cfc6dc' : c; pen.fillRect(l, t, w, h); drawBits(pen, u.kind, l + 2, t + 2, 2, f.paper); pen.fillStyle = f.ink; pen.fillRect(l, t + 21, w, 4); pen.fillStyle = '#8ff06a'; pen.fillRect(l, t + 22, Math.round(w * k / 2) * 2, 3);
    } else {
      pen.fillStyle = f.ink; pen.fillRect(x - 0.75, t + h, 1.5, 8);
      pen.beginPath(); pen.roundRect(l, t, w, h, id === 'print' ? 1 : 3); pen.fillStyle = gone ? '#cbc3bb' : id === 'print' ? f.paper : c; pen.fill();
      pen.lineWidth = id === 'print' ? 1.4 : 1; pen.strokeStyle = id === 'print' ? f.ink : id === 'yokai' ? (u.side ? '#b58cff' : '#9fe4ff') : '#f0cf86'; pen.stroke();
      if (id === 'print') { pen.fillStyle = c; pen.fillRect(l + 0.7, t + 0.7, w - 1.4, 3); }
      drawIcon(pen, u.kind, l + 4, t + 5, 14, id === 'print' ? c : f.paper);
      pen.fillStyle = 'rgba(0,0,0,.28)'; pen.fillRect(l + 3, t + 21, w - 6, 2); pen.fillStyle = id === 'print' ? f.ink : f.paper; pen.fillRect(l + 3, t + 21, (w - 6) * k, 2);
    }
    pen.globalAlpha = 1;
  }
}
let dealt: { u: Unit; n: HTMLElement; bar: HTMLElement; box: HTMLElement }[] = [];
function deal(): void {
  const f = FACE[id];
  dealt = stage.sim.units.filter((u) => u.side === 0).slice(0, 7).map((u) => {
    const box = document.createElement('div'), c = document.createElement('canvas'), n = document.createElement('b'), bar = document.createElement('i');
    c.width = c.height = 72; const g = c.getContext('2d')!;
    if (id === 'pixel') drawBits(g, u.kind, 4, 4, 7, f.paper); else drawIcon(g, u.kind, 8, 8, 56, id === 'print' ? f.ink : f.paper);
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', STATS[u.kind].name);
    box.append(c, n, bar); return { u, n, bar, box };
  });
  cards.replaceChildren(...dealt.map((d) => d.box));
  tally();
}
function tally(): void {
  for (const { u, n, bar, box } of dealt) { n.textContent = String(u.state === 'gone' ? 0 : u.men.length); bar.style.width = `${clamp((u.men.length / u.total) * 100, 0, 100)}%`; box.className = u.state === 'ok' ? '' : 'lost'; }
  const a = stage.sim.count(0), b = stage.sim.count(1);
  $('#you').textContent = `${a} men`; $('#them').textContent = `${b} against you`; $('#odds i').style.width = `${(a / (a + b || 1)) * 100}%`;
}

// ---- touch
$('#looks').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) show(b.dataset.id as Id); });
const zoom = $('#zoom');
const label = () => { zoom.textContent = near ? 'See it all' : 'Up close'; };
zoom.addEventListener('click', () => { near = !near; goal = { ...(near ? CLOSE : WIDE)[id] }; label(); });
const touch = new Map<number, { x: number; y: number }>();
over.addEventListener('pointerdown', (e) => { touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); over.setPointerCapture(e.pointerId); goal = null; });
over.addEventListener('pointermove', (e) => {
  const was = touch.get(e.pointerId); if (!was) return;
  const now = { x: e.clientX, y: e.clientY }, m = cam.span / Math.min(W, H) / touch.size;
  if (touch.size === 2) { const o = [...touch].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(was.x - o.x, was.y - o.y), b = Math.hypot(now.x - o.x, now.y - o.y); if (b > 10) zoomTo(cam.span * (a / b)); }
  cam.x = clamp(cam.x - (now.x - was.x) * m, -40, 40); cam.y = clamp(cam.y + (now.y - was.y) * m * 1.7, -60, 70);
  touch.set(e.pointerId, now);
});
const zoomTo = (s: number) => { cam.span = clamp(s, id === 'pixel' ? 33 : 13, 84); near = cam.span < 40; label(); };
for (const t of ['pointerup', 'pointercancel'] as const) over.addEventListener(t, (e) => touch.delete(e.pointerId));
over.addEventListener('wheel', (e) => { e.preventDefault(); goal = null; zoomTo(cam.span * Math.exp(e.deltaY * 0.0015)); }, { passive: false });
for (const t of ['touchstart', 'touchmove', 'contextmenu', 'selectstart']) over.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) show(IDS[(IDS.indexOf(id) + d + 4) % 4]); });
addEventListener('resize', size);

show('print'); label();
let last = performance.now(), count = 0;
function frame(now: number): void {
  const dt = clamp((now - last) / 1000, 0, 0.1); last = now; time += dt;
  if (!document.hidden) {
    const was = stage.sim; stage.update(dt); if (stage.sim !== was) deal();
    if (goal) { const k = 1 - Math.exp(-dt * 3.4); cam.x = lerp(cam.x, goal.x, k); cam.y = lerp(cam.y, goal.y, k); cam.span = Math.exp(lerp(Math.log(cam.span), Math.log(goal.span), k)); if (Math.abs(cam.span - goal.span) < 0.05) goal = null; }
    look?.draw(stage.sim, stage.fx, cam, time);
    flags();
    if (++count % 15 === 0) tally();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as unknown as { __art: unknown }).__art = { show, cam, get stage() { return stage; }, get frames() { return count; }, get id() { return id; } }; // a handle for tests
