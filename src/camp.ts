// Between battles: the camp beside the road, who sits round the fire, and the two sheets: what you're offered, and how your men are shared out.
import type { Campaign } from './campaign.ts';
import { $ } from './hud.ts';
import { drawIcon } from './icons.ts';
import type { Season } from './land.ts';
import { type Scene, type Tonight, portrait } from './looks/scene.ts';
import { type Army, LEAST, MOST, ORDER, type Run, divide, men, next, offer, shift, take } from './run.ts';
import type { Kind } from './units.ts';
import { clamp } from './util.ts';

const make = <T extends HTMLElement>(tag: string, cls = '', text = '') => { const e = document.createElement(tag) as T; if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const icon = (k: Kind, colour: string) => { const c = make<HTMLCanvasElement>('canvas'); c.width = c.height = 72; drawIcon(c.getContext('2d')!, k, 7, 7, 58, colour); return c; };

/** Who the painter should put in camp tonight. */
export const tonight = (run: Run, season: Season): Tonight => ({ seed: run.seed, step: run.step, men: men(run), kinds: (['spear', 'bow', 'sword', 'gun'] as const).filter((k) => men(run, k)), captain: men(run, 'general') > 0, horses: men(run, 'horse') > 0, guests: run.offers, joined: run.offers.length ? null : run.took[run.took.length - 1] ?? null, season });

export type CampOn = { march(): void; leave(): void; took(run: Run): void };
export class Camp {
  private run!: Run; private camp: Campaign; private on: CampOn; private shut: () => void = () => {}; private marching = false;
  constructor(camp: Campaign, on: CampOn) {
    this.camp = camp; this.on = on;
    $('#who').addEventListener('click', () => this.offers()); $('#mine').addEventListener('click', () => this.army(this.run, () => this.open(this.run)));
    $('#march').addEventListener('click', () => { if (this.run.offers.length) { this.marching = true; this.offers(); } else on.march(); });
    $('#leave').addEventListener('click', () => on.leave());
    $('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) this.close(); });
  }
  /** Everything it says, from how the run stands. */
  open(run: Run): void {
    this.run = run; const b = next(run), n = run.road.length;
    $('#road').replaceChildren(...run.road.map((_, i) => make('i', i < run.step ? 'done' : i === run.step ? 'now' : i === n - 1 ? 'end' : '')));
    $('#road').setAttribute('aria-label', `${run.step} of ${n} battles won`);
    $('#news').textContent = run.news || (run.step ? '' : 'The castle is a long way off yet.'); $('#news').hidden = !$('#news').textContent;
    $('#who').hidden = !run.offers.length; $('#who').textContent = 'Three offers'; $('#mine').textContent = `Your ${men(run)} men`;
    $('#next h2').textContent = b.name; $('#next p').textContent = b.brief; $('#next small').textContent = run.step === n - 1 ? 'The last battle' : `Battle ${run.step + 1} of ${n}`;
  }
  /** Hangs the paper tags over what they belong to. */
  tags(s: Scene, w: number): void {
    for (const [q, [x, y]] of [['#who', s.who], ['#mine', s.mine]] as const) { const e = $(q); if (e.hidden) continue; const half = e.offsetWidth / 2, at = clamp(x - half, 8, w - half * 2 - 8); e.style.transform = `translate(${at.toFixed(1)}px, ${(y - e.offsetHeight).toFixed(1)}px)`; e.style.setProperty('--at', `${(x - at).toFixed(1)}px`); }
  }
  /** Touching one of the visitors is as good as the button. */
  touch(s: Scene, x: number, y: number): void { const g = s.spots.find((q) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h); if (g && this.run.offers.length) this.offers(); }
  close(): void { if ($('#sheet').hidden) return; $('#sheet').hidden = true; this.marching = false; this.shut(); }
  get up(): boolean { return !$('#sheet').hidden; }
  private show(title: string, sub: string, body: HTMLElement[], shut: () => void): void { $('#sheet h2').textContent = title; $('#sheet p').textContent = sub; $('#body').replaceChildren(...body); $('#sheet').hidden = false; this.shut = shut; }

  private offers(): void {
    const run = this.run, go = this.marching;
    this.show('Three offers', 'You can take one.', run.offers.map((id) => {
      const o = offer(id), b = make<HTMLButtonElement>('button', 'offer'), t = make('span'); t.append(make('b', '', o.name), make('small', '', o.text)); b.append(portrait(id, 74, '#6f86a0'), t);
      b.addEventListener('click', () => { take(run, id); run.news = `${o.name}: ${o.text[0].toLowerCase()}${o.text.slice(1)}.`; this.close(); this.on.took(run); if (go) this.on.march(); });
      return b;
    }), () => {});
  }
  /** Shares the men out into units: buttons for how many, and a line to pull for how big. */
  army(a: Army, done: () => void): void {
    const rows = ORDER.filter((k) => men(a, k)).map((k) => {
      const row = make('div', 'kind'), name = make('span'), bar = make('div', 'bar'), less = make<HTMLButtonElement>('button', '', '\u2212'), more = make<HTMLButtonElement>('button', '', '+');
      less.setAttribute('aria-label', `Fewer units of ${this.camp.unit[k]}`); more.setAttribute('aria-label', `More units of ${this.camp.unit[k]}`);
      const us = () => a.army.filter((s) => s.kind === k);
      const draw = () => { name.replaceChildren(icon(k, '#2b2433'), make('b', '', this.camp.unit[k]), document.createTextNode(` ${men(a, k)}`)); bar.replaceChildren(...us().map((s) => { const e = make('i', '', String(s.men)); e.style.flexGrow = String(s.men); return e; })); };
      let held = -1; // which line the finger has hold of
      const at = (e: PointerEvent) => { const r = bar.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * men(a, k); };
      bar.addEventListener('pointerdown', (e) => { const list = us(); if (list.length < 2) return; const x = at(e); let sum = 0, best = 1e9; held = 0; list.slice(0, -1).forEach((s, i) => { sum += s.men; if (Math.abs(sum - x) < best) { best = Math.abs(sum - x); held = i; } }); bar.setPointerCapture(e.pointerId); });
      bar.addEventListener('pointermove', (e) => { if (held < 0) return; const before = us().slice(0, held).reduce((n, s) => n + s.men, 0); shift(a, k, held, at(e) - before); draw(); });
      for (const t of ['pointerup', 'pointercancel'] as const) bar.addEventListener(t, () => { held = -1; });
      const press = (by: 1 | -1) => () => { if (divide(a, k, by)) { rows.forEach((r) => r.draw()); all(); } };
      less.addEventListener('click', press(-1)); more.addEventListener('click', press(1)); row.append(name, bar, less, more);
      return { row, draw: () => { draw(); less.disabled = us().length < 2; more.disabled = k === 'general' || a.army.length >= MOST || men(a, k) < (us().length + 1) * LEAST; } };
    });
    const sub = () => `${men(a).toLocaleString('en')} men in ${a.army.length} units. Nine is the most you can lead.`, all = () => { $('#sheet p').textContent = sub(); };
    const tip = make('p', 'tip', 'Press + to split them. Then pull the line between two units to make one bigger.'), ok = make<HTMLButtonElement>('button', 'big', 'Done'); ok.addEventListener('click', () => this.close());
    rows.forEach((r) => r.draw()); this.show('Your army', sub(), [...rows.map((r) => r.row), tip, ok], done);
  }
}
