// The buttons round the edge: your units' cards, their skills, and the menus. Plain page elements over the battle.
import { type Campaign, LOOKS, type LookId } from './campaign.ts';
import { FACE } from './overlay.ts';
import { drawBits, drawIcon } from './icons.ts';
import type { Sim, Unit } from './sim.ts';
import { type Kind, STATS } from './units.ts';
import { clamp } from './util.ts';

export const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T;
const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export type HudOn = { pick(u: Unit, on: boolean): void; all(): void; none(): void; look(u: Unit): void; skill(k: Kind): void; stop(): void; begin(): void; watch(): void; undo(): void; units(): void; away(): void };

export class Hud {
  id: LookId = 'print';
  private cards: { u: Unit; box: HTMLElement; n: HTMLElement; bar: HTMLElement; pic: HTMLCanvasElement }[] = [];
  private acts: { k: Kind; b: HTMLButtonElement; fill: HTMLElement }[] = [];
  private shown = ''; private on: HudOn; private camp: Campaign;

  constructor(camp: Campaign, on: HudOn) {
    this.on = on; this.camp = camp;
    // slide along the cards to pick several; tap one twice to look at it
    const row = $('#cards'); let sweeping: boolean | null = null, last: Unit | null = null, tapped = 0;
    const hit = (e: PointerEvent) => this.cards.find(({ box }) => { const r = box.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY > r.top - 24 && e.clientY < r.bottom + 30; })?.u ?? null;
    row.addEventListener('pointerdown', (e) => {
      const u = hit(e); if (!u) return;
      row.setPointerCapture(e.pointerId);
      if (u === last && e.timeStamp - tapped < 320) { on.look(u); on.pick(u, true); sweeping = null; last = null; return; }
      tapped = e.timeStamp; last = u; sweeping = !u || !this.picked.has(u); on.pick(u, sweeping);
    });
    row.addEventListener('pointermove', (e) => { if (sweeping === null) return; const u = hit(e); if (u && u !== last) { last = u; on.pick(u, sweeping); } });
    for (const t of ['pointerup', 'pointercancel'] as const) row.addEventListener(t, () => { sweeping = null; });
  }
  picked = new Set<Unit>();
  private icon(c: HTMLCanvasElement, k: Kind, colour: string): void { c.width = c.height = 72; const g = c.getContext('2d')!; if (this.id === 'pixel') drawBits(g, k, 4, 4, 7, colour); else drawIcon(g, k, 7, 7, 58, colour); }

  deal(sim: Sim): void {
    this.cards = sim.units.filter((u) => u.side === 0).map((u) => {
      const box = make('div', 'card'), pic = document.createElement('canvas'), n = make('b'), bar = make('i');
      box.setAttribute('role', 'button'); box.setAttribute('aria-label', this.camp.unit[u.kind]); this.icon(pic, u.kind, FACE[this.id].paper); box.append(pic, n, bar); return { u, box, n, bar, pic };
    });
    $('#cards').replaceChildren(...this.cards.map((c) => c.box)); this.shown = '';
  }
  /** Called a few times a second, and at once when you pick somebody. */
  update(sim: Sim, deploy: boolean, undo = false): void {
    for (const { u, box, n, bar } of this.cards) {
      const lost = u.state !== 'ok', max = STATS[u.kind].ammo, dry = !!max && !u.men.some((m) => m.ammo > 0);
      n.textContent = String(u.state === 'gone' ? 0 : u.men.length); bar.style.width = `${clamp((u.men.length / u.total) * 100, 0, 100)}%`;
      box.className = `card${lost ? ' lost' : ''}${this.picked.has(u) ? ' on' : ''}${!lost && u.contact > 0.08 ? ' hot' : ''}${!lost && u.morale < STATS[u.kind].morale * 0.3 ? ' shaky' : ''}${dry && !lost ? ' dry' : ''}`;
      box.setAttribute('aria-pressed', String(this.picked.has(u)));
    }
    const a = sim.count(0), b = sim.count(1);
    $('#you').textContent = a.toLocaleString('en'); $('#them').textContent = b.toLocaleString('en'); $('#odds i').style.width = `${(a / (a + b || 1)) * 100}%`;
    this.raid = sim.goal.kind === 'raid'; this.buttons(deploy, undo); this.ready();
  }
  private raid = false;
  private buttons(deploy: boolean, undo: boolean): void {
    const kinds = [...new Set([...this.picked].map((u) => u.kind))], raid = this.raid, key = `${raid}${deploy}${undo}${kinds.join()}${this.picked.size > 0}${this.id}`; if (key === this.shown) return;
    this.shown = key; this.acts = []; const row = $('#acts'), many = kinds.length > 2, out: HTMLElement[] = [], button = (cls: string, text: string, go: () => void, label = text) => { const b = make('button', cls, text) as HTMLButtonElement; b.setAttribute('aria-label', label); b.addEventListener('click', go); return b; };
    const drop = () => button('drop', many ? '\u2715' : 'Deselect', () => this.on.none(), 'Deselect');
    // nobody picked: no button here can upset an order
    if (!this.picked.size) { if (undo) out.push(button('undo', 'Undo', () => this.on.undo(), 'Take back the last order')); if (deploy && !raid) { out.push(button('units', 'Units', () => this.on.units(), 'Split or join your units')); if (!undo) out.push(button('all', 'Everyone', () => this.on.all(), 'Pick everyone')); } out.push(deploy ? button('go', raid ? 'Wait for them' : 'Begin', () => this.on.begin()) : button('eye', 'Watch', () => this.on.watch(), 'Watch from the field')); if (raid && !deploy) out.push(button('stop', 'Fall back', () => this.on.away(), 'Everybody gets out of there')); }
    else {
      // spears make their wall by themselves when they stand, so they need no button for it
      if (!deploy) for (const k of kinds) if (STATS[k].skill.secs) { const b = button(many ? 'act small' : 'act', '', () => this.on.skill(k), this.camp.skill[k]), pic = document.createElement('canvas'), fill = make('i'); this.icon(pic, k, FACE[this.id].paper); b.append(fill, pic); if (!many) b.append(make('span', '', this.camp.skill[k])); out.push(b); this.acts.push({ k, b, fill }); }
      if (deploy) out.push(button('go', raid ? 'Wait for them' : 'Begin', () => this.on.begin()), drop());
      else if (raid) out.push(button('stop', 'Fall back', () => this.on.away(), 'They get out of there'), drop());
      else out.push(button('stop', 'Halt', () => this.on.stop(), 'Halt here'), drop());
    }
    row.replaceChildren(...out);
  }
  private ready(): void {
    for (const { k, b, fill } of this.acts) { const us = [...this.picked].filter((u) => u.kind === k), s = STATS[k].skill, best = Math.min(...us.map((u) => u.rest)), on = us.some((u) => u.on > 0); fill.style.width = `${s.rest ? (1 - best / s.rest) * 100 : 100}%`; b.classList.toggle('lit', on); b.classList.toggle('wait', best > 0 && !on); }
  }
  hint(text: string): void { const h = $('#hint'); if (h.textContent !== text) h.textContent = text; h.hidden = !text; }
  looks(ids: LookId[], now: LookId, go: (id: LookId) => void): void {
    $('#looks').hidden = ids.length < 2;
    $('#looks').replaceChildren(...ids.map((id) => { const b = make('button', '', LOOKS[id]); b.dataset.id = id; b.setAttribute('aria-pressed', String(id === now)); b.addEventListener('click', () => go(id)); return b; }));
  }
}
