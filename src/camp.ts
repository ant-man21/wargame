// Between battles: the camp beside the road, who sits round the fire, and the two sheets: what you're offered, and how your men are shared out.
import type { Campaign } from './campaign.ts';
import { $ } from './hud.ts';
import { drawIcon } from './icons.ts';
import type { Season } from './land.ts';
import { type Scene, type Tonight, portrait } from './looks/scene.ts';
import { type View, prizeIcon } from './looks/vista.ts';
import { battle } from './battles.ts';
import { type Army, LEAST, MOST, ORDER, PRIZES, type Run, ARMIES, RAISE, brief, choose, divide, knows, men, next, offer, prize, shift, stop, take, wait, ways, wounded, type Party, marching, parties, picked } from './run.ts';
import { MARKS } from './stories.ts';
import type { Sim } from './sim.ts';
import type { Kind, Trick } from './units.ts';
import { clamp } from './util.ts';

const make = <T extends HTMLElement>(tag: string, cls = '', text = '') => { const e = document.createElement(tag) as T; if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const icon = (k: Kind, colour: string) => { const c = make<HTMLCanvasElement>('canvas'); c.width = c.height = 72; drawIcon(c.getContext('2d')!, k, 7, 7, 58, colour); return c; };

/** One, two and three. */
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] ?? '');

/** Who the painter should put in camp tonight. */
export const tonight = (run: Run, season: Season): Tonight => ({ seed: run.seed, step: run.step, men: men(run), kinds: (['spear', 'guard', 'bow', 'ranger', 'sword', 'gun'] as const).filter((k) => men(run, k)), captain: men(run, 'general') > 0, horses: men(run, 'horse') > 0, guests: run.offers, joined: run.offers.length ? null : run.took[run.took.length - 1] ?? null, season, sky: run.sky });

/** What you can see from the fork, for the painter: the ways on, and what's behind them. */
export const view = (run: Run, season: Season): View => ({ night: tonight(run, season), near: run.rows[run.step].map((s) => s.id), beyond: (run.rows[run.step + 1] ?? []).map((s) => s.id).filter((id) => id !== 'castle'), pick: run.rows[run.step].indexOf(stop(run)) });
const DAY = { open: 'Open battle', attack: 'Attack', defend: 'Defend', ambush: 'Ambush' };

/** A painted scene with a few lines, and what you can do about it. `got`: what came of the last thing you did. */
export type Page = { set: string; small?: string; title: string; text: string; got?: { kind?: Kind; text: string; up: boolean }[]; can: { say: string; hint?: string; no?: boolean; go: () => void }[] };
/** What's different about a run after something happened to it. */
export function since(a: Run, b: Run, rival: string): NonNullable<Page['got']> {
  const out: NonNullable<Page['got']> = ORDER.flatMap((k) => { const d = men(b, k) - men(a, k); return d ? [{ kind: k, text: `${d > 0 ? '+' : '\u2212'}${Math.abs(d)}`, up: d > 0 }] : []; }), g = (b.grade.spear ?? 1) - (a.grade.spear ?? 1), e = b.edge / a.edge;
  if (g) out.push({ text: g > 0 ? 'Your army fights better' : 'Your army fights worse', up: g > 0 });
  if (Math.abs(e - 1) > 0.01) out.push({ text: `${Math.round(Math.abs(1 - e) * 100)}% ${e < 1 ? 'fewer' : 'more'} enemies next`, up: e < 1 });
  if (b.host !== a.host) out.push({ text: b.host > a.host ? `${rival} gets ${b.host - a.host} more men` : `${rival} loses ${a.host - b.host} men`, up: b.host < a.host });
  for (const m of b.marks) if (!a.marks.includes(m) && MARKS[m]) out.push(MARKS[m]!); return out;
}

export type CampOn = { march(): void; road(): void; chose(run: Run): Sim; back(): void; leave(): void; raid(party: Party): void; took(run: Run): void };
export class Camp {
  private run!: Run; private camp: Campaign; private on: CampOn; private shut: () => void = () => {}; private marching = false;
  constructor(camp: Campaign, on: CampOn) {
    this.camp = camp; this.on = on;
    $('#who').addEventListener('click', () => this.offers()); $('#mine').addEventListener('click', () => this.army(this.run, () => this.open(this.run)));
    $('#march').addEventListener('click', () => { if (this.run.offers.length) { this.marching = true; this.offers(); } else on.road(); });
    $('#back2').addEventListener('click', () => on.back()); $('#go2').addEventListener('click', () => on.march());
    $('#raid').addEventListener('click', () => this.raid());
    $('#leave').addEventListener('click', () => on.leave());
    $('#rest').addEventListener('click', () => { const r = this.run, was = men(r), more = r.host; wait(r); const up = men(r) - was; r.news = `You rest for a day. ${up ? `${up} wounded can fight again. ` : ''}${camp.rival.name} gets ${r.host - more} more men.`; on.took(r); });
    $('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) this.close(); });
  }
  /** Everything it says, from how the run stands. */
  open(run: Run): void {
    this.run = run; const n = run.rows.length, left = n - 1 - run.step;
    $('#road').replaceChildren(...run.rows.map((_, i) => make('i', i < run.step ? 'done' : i === run.step ? 'now' : i === n - 1 ? 'end' : '')));
    $('#road').setAttribute('aria-label', `${run.step} of ${n} battles won`);
    $('#news').textContent = run.news || (run.step ? '' : 'The castle is at the other end of the valley.'); $('#news').hidden = !$('#news').textContent;
    $('#who').hidden = !run.offers.length; $('#who').textContent = 'Three offers'; $('#mine').textContent = `Your ${men(run)} men`;
    const many = ways(run).length; $('#next small').textContent = left ? `${left} ${left > 1 ? 'battles' : 'battle'} until the castle` : 'The last battle'; $('#next h2').textContent = left ? (many > 1 ? 'Choose a battle' : 'The next battle') : next(run).name;
    const w = run.sky === 'clear' ? '' : `${this.camp.sky[run.sky].day} tomorrow: ${this.camp.sky[run.sky].then}. `, hurt = wounded(run); $('#next p').textContent = `${w}${hurt ? `You have ${hurt} wounded. ` : ''}${this.camp.rival.name} has ${run.host.toLocaleString('en')} men left.`;
    const b = $<HTMLButtonElement>('#rest'); b.hidden = !run.step; b.replaceChildren('Rest a day', make('small', '', `${hurt ? 'Heals wounded, ' : ''}${this.camp.rival.name} gets ${RAISE} men`));
  }
  /** The card on the map: what's there, who's there, and what it brings. `sim`: both armies, already on the field. */
  way(run: Run, sim: Sim): void {
    this.run = run; const s = stop(run), b = next(run), have = new Map<Kind, number>(); for (const u of sim.units) if (u.side) have.set(u.kind, (have.get(u.kind) ?? 0) + u.total); for (const m of sim.later) have.set(m.kind, (have.get(m.kind) ?? 0) + (m.men ?? 0));
    this.seen = have; $('#way small').textContent = `${DAY[b.way]}${run.sky === 'clear' ? '' : ` in the ${run.sky}`}${s.hard ? ', more enemies than usual' : ''}`; const k = Object.keys(knows(run)) as Trick[]; $('#knows').hidden = !k.length; const l = this.camp.rival.learns; $('#knows').textContent = `${this.camp.rival.name} is ready for your ${list(k.map((t) => l[t].your))}. He brings ${list(k.flatMap((t) => l[t].brings))}.`; $('#way h2').textContent = b.name; $('#way p').textContent = brief(run);
    $('#foes').replaceChildren(...ORDER.filter((k) => have.get(k)).map((k) => { const e = make('span', '', String(have.get(k))); e.prepend(icon(k, '#b4351f')); e.title = this.camp.unit[k]; return e; })); $('#foes').setAttribute('aria-label', `Your scouts saw: ${[...have].map(([k, n]) => `${n} ${this.camp.unit[k]}`).join(', ')}`);
    const out = picked(run), cut = out ? out.cut.reduce((a, n) => a + n, 0) : 0; $('#raid').hidden = !marching(run); $('#cut').hidden = !out; $('#cut').textContent = cut ? `Your ambush stopped ${cut} of them.` : 'Your ambush didn\u2019t stop anyone.';
    const w = $('#win'), p = PRIZES[s.prize]; w.hidden = !p; if (p) { const c = make<HTMLCanvasElement>('canvas'); c.width = c.height = 72; prizeIcon(c.getContext('2d')!, p.kind, 7, 7, 58, '#2f5d8c'); w.replaceChildren(document.createTextNode('If you win: '), c, make('b', '', prize(run, s))); }
  }
  /** What the scouts say about his army on the march, and who could go and meet it. */
  raid(): void {
    const run = this.run, guest: Partial<Record<Kind, string>> = { bow: 'hunters', ranger: 'yumi', gun: 'guns', sword: 'ronin', spear: 'farmers', guard: 'monks', horse: 'herd' }, all = this.seen.get('horse') ?? 0, low = (k: Kind) => this.camp.unit[k].toLowerCase();
    this.show('Ambush them tonight', `${next(run).march} ${all > 9 ? `Their ${all} cavalry will come soon after you attack.` : 'They have no cavalry.'} Men you lose there are gone for good.`, parties(run).map((p) => {
      const [a, c] = p.kinds, b = make<HTMLButtonElement>('button', 'offer'), t = make('span'); t.append(make('b', '', a === c ? `${p.men} ${low(a)}` : `${p.men / 2} ${low(a)}, ${p.men / 2} ${low(c)}`), make('small', '', a === c ? this.camp.light[a] : 'Half shoot, half attack')); b.append(portrait(guest[a]!, 74, '#6f86a0'), t);
      b.addEventListener('click', () => { this.close(); this.on.raid(p); }); return b;
    }), () => {});
  }
  /** Who the scouts saw. */
  private seen = new Map<Kind, number>();
  /** A board with its name in front of each place you could go to. */
  stops(run: Run, spots: [number, number][], w: number): void {
    const row = run.rows[run.step], all = row.map((s, i) => { const b = make<HTMLButtonElement>('button', '', battle(s.id).name); b.setAttribute('aria-pressed', String(s === stop(run))); b.addEventListener('click', () => { if (s === stop(run)) return; choose(run, i); all.forEach((o, j) => o.setAttribute('aria-pressed', String(i === j))); this.way(run, this.on.chose(run)); }); return b; });
    $('#stops').replaceChildren(...all); all.forEach((b, i) => { const half = b.offsetWidth / 2 + 6; b.style.left = `${clamp(spots[i][0], half, w - half)}px`; b.style.top = `${spots[i][1]}px`; });
  }
  /** Before you set out: which army, which is also how you mean to win. */
  styles(done: (id: string) => void): void {
    this.show('Choose your army', 'Your father\u2019s friends in the valley can give you one of these four armies.', ARMIES.map((s) => { const b = make<HTMLButtonElement>('button', 'offer'), t = make('span'), line = make('span', 'roll'); const have = new Map<Kind, number>(); for (const [k, n] of s.army) have.set(k, (have.get(k) ?? 0) + n); line.append(...[...have].map(([k, n]) => { const e = make('span', '', String(n)); e.prepend(icon(k, '#2f5d8c')); e.title = this.camp.unit[k]; return e; })); t.append(make('b', '', s.name), make('small', '', s.text), line); b.append(portrait({ anvil: 'spears', rush: 'ronin', rain: 'yumi', wall: 'monks' }[s.id]!, 74, '#6f86a0'), t); b.addEventListener('click', () => { this.close(); done(s.id); }); return b; }), () => {});
  }
  /** The card in a painted scene. */
  tale(p: Page): void {
    $('#tale small').textContent = p.small ?? ''; $('#tale h2').textContent = p.title; $('#tale p').textContent = p.text; $('#got').replaceChildren(...(p.got ?? []).map((g) => { const e = make('span', g.up ? 'up' : 'down', g.text); if (g.kind) { e.prepend(icon(g.kind, g.up ? '#2f5d8c' : '#b4351f')); e.title = this.camp.unit[g.kind]; } return e; }));
    $('#says').replaceChildren(...p.can.map((c) => { const b = make<HTMLButtonElement>('button', c.hint === undefined ? 'say go' : 'say', c.say); if (c.hint) b.append(make('small', '', c.hint)); b.disabled = !!c.no; b.addEventListener('click', () => c.go()); return b; })); $('#tale .card2').scrollTop = 0;
  }
  /** Hangs the paper tags over what they belong to. */
  tags(s: Scene, w: number): void {
    const at = ([['#mine', s.mine], ['#who', s.who]] as const).filter(([q]) => !$(q).hidden).map(([q, [x, y]]) => { const e = $(q), half = e.offsetWidth / 2; return { e, x, l: clamp(x - half, 8, w - half * 2 - 8), y: y - e.offsetHeight }; });
    if (at[1] && at[1].l + at[1].e.offsetWidth + 6 > at[0].l && Math.abs(at[1].y - at[0].y) < at[0].e.offsetHeight + 4) at[1].y = at[0].y - at[1].e.offsetHeight - 5; // no room side by side: one above the other
    for (const { e, x, l, y } of at) { e.style.transform = `translate(${l.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.setProperty('--at', `${(x - l).toFixed(1)}px`); }
  }
  /** Touching one of the visitors is as good as the button. */
  touch(s: Scene, x: number, y: number): void { const g = s.spots.find((q) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h); if (g && this.run.offers.length) this.offers(); }
  close(): void { if ($('#sheet').hidden) return; $('#sheet').hidden = true; this.marching = false; this.shut(); }
  get up(): boolean { return !$('#sheet').hidden; }
  private show(title: string, sub: string, body: HTMLElement[], shut: () => void): void { $('#sheet h2').textContent = title; $('#sheet p').textContent = sub; $('#body').replaceChildren(...body); $('#sheet').hidden = false; this.shut = shut; }

  private offers(): void {
    const run = this.run, go = this.marching;
    this.show('Three offers', 'Three visitors have come to your camp. You can accept one offer.', run.offers.map((id) => {
      const o = offer(id), b = make<HTMLButtonElement>('button', 'offer'), t = make('span'); t.append(make('b', '', o.name), make('small', '', o.text)); b.append(portrait(id, 74, '#6f86a0'), t);
      b.addEventListener('click', () => { take(run, id); run.news = `${o.name}: ${o.text[0].toLowerCase()}${o.text.slice(1)}.`; this.close(); this.on.took(run); if (go) this.on.road(); });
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
    const sub = () => `${men(a).toLocaleString('en')} men in ${a.army.length} units. You can lead nine units at most.`, all = () => { $('#sheet p').textContent = sub(); };
    const tip = make('p', 'tip', 'Press + to split them into more units. Drag the line between two units to change their size.'), ok = make<HTMLButtonElement>('button', 'big', 'Done'); ok.addEventListener('click', () => this.close());
    rows.forEach((r) => r.draw()); this.show('Your army', sub(), [...rows.map((r) => r.row), tip, ok], done);
  }
}
