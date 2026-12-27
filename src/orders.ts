// Turns what the finger drew into places for units. Used both to show the plan and to give the order.
import { STATS, files } from './units.ts';
import type { Unit } from './sim.ts';
import { FIELD } from './land.ts';
import { type Pt, clamp, dist } from './util.ts';

export type Spot = { u: Unit; x: number; y: number; f: number; cols: number };

/** Where man k of n stands in a unit facing f. Row 0 is the front; the last row is centred. */
export function slot(s: { x: number; y: number; f: number; cols: number }, gap: number, n: number, k: number): Pt {
  const rows = Math.ceil(n / s.cols), row = Math.floor(k / s.cols), inRow = row === rows - 1 ? n - row * s.cols : s.cols;
  const side = ((k % s.cols) - (inRow - 1) / 2) * gap, ahead = ((rows - 1) / 2 - row) * gap;
  const c = Math.cos(s.f), q = Math.sin(s.f);
  return { x: s.x + q * side + c * ahead, y: s.y - c * side + q * ahead };
}
export const inField = (p: Pt): Pt => ({ x: clamp(p.x, -FIELD.x, FIELD.x), y: clamp(p.y, FIELD.south, FIELD.north) });

const nearest = (p: Pt, foes: Unit[]) => foes.reduce<Unit | null>((b, u) => (!b || dist(p, { x: u.cx, y: u.cy }) < dist(p, { x: b.cx, y: b.cy }) ? u : b), null);

/** A line drawn on the ground. Foot and guns take the line with horses on its ends, bows stand behind them, and the general behind everybody. */
export function drawn(units: Unit[], path: Pt[], foes: Unit[]): Spot[] {
  if (!units.length || path.length < 2) return [];
  const of = (...k: Unit['kind'][]) => units.filter((u) => k.includes(u.kind)), foot = of('spear', 'guard', 'sword', 'gun', 'giant'), horses = of('horse').sort((p, q) => p.cx - q.cx), bows = of('bow', 'ranger'), lead = of('general');
  const front = foot.length ? foot : bows.length ? bows : horses.length ? horses : lead, spots = line(front === horses ? horses : [...front, ...horses], path, foes);
  if (!spots.length) return [];
  const x = spots.reduce((n, s) => n + s.x, 0) / spots.length, y = spots.reduce((n, s) => n + s.y, 0) / spots.length, c = spots.reduce((n, s) => n + Math.cos(s.f), 0), q = spots.reduce((n, s) => n + Math.sin(s.f), 0), l = Math.hypot(c, q) || 1;
  const deep = (s: Spot) => Math.ceil(s.u.men.length / s.cols) * STATS[s.u.kind].gap;
  let back = Math.max(...spots.filter((s) => front.includes(s.u)).map(deep)) / 2;
  const behind = (list: Unit[], d: number) => line(list, path.map((p) => ({ x: p.x - (c / l) * d, y: p.y - (q / l) * d })), foes);
  if (front !== bows && bows.length) { const row = behind(bows, back + 8); spots.push(...row); back += 8 + Math.max(...row.map(deep)) / 2; }
  if (front !== lead) lead.forEach((u, i) => spots.push({ u, ...inField({ x: x - (c / l) * (back + 9) + i * 14, y: y - (q / l) * (back + 9) }), f: Math.atan2(q, c), cols: files('general', u.men.length) }));
  return spots;
}
/** Every unit takes its share of the line, in the order they already stand, horses outermost. It may bend. */
function line(units: Unit[], path: Pt[], foes: Unit[]): Spot[] {
  const a = path[0], z = path[path.length - 1];
  const way = units.length === 1 ? [a, z] : path; // one unit is always straight
  const at: number[] = [0];
  for (let i = 1; i < way.length; i++) at.push(at[i - 1] + dist(way[i - 1], way[i]));
  const len = at[at.length - 1] || 1;
  const point = (d: number): Pt => { let i = 1; while (i < way.length - 1 && at[i] < d) i++; const t = clamp((d - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1); return { x: way[i - 1].x + (way[i].x - way[i - 1].x) * t, y: way[i - 1].y + (way[i].y - way[i - 1].y) * t }; };
  const dx = z.x - a.x, dy = z.y - a.y;
  const mid = { x: units.reduce((n, u) => n + u.cx, 0) / units.length, y: units.reduce((n, u) => n + u.cy, 0) / units.length };
  const place = (u: Unit) => { const d = (u.cx - mid.x) * dx + (u.cy - mid.y) * dy; return u.kind === 'horse' ? d + Math.sign(d || 1) * 1e6 : d; };
  const row = [...units].sort((p, q) => place(p) - place(q));
  const share = row.map((u) => files(u.kind, u.men.length) * STATS[u.kind].gap), all = share.reduce((s, w) => s + w, 0);
  let d = 0;
  return row.map((u, i) => {
    const s = STATS[u.kind], w = (share[i] / all) * len, pad = units.length > 1 ? Math.min(1.2, w * 0.1) : 0, p = point(d + pad), q = point(d + w - pad);
    d += w;
    const m = inField({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }), foe = nearest(m, foes);
    let f = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    // they always face the enemy, whichever way you drew it
    if (foe ? Math.cos(f) * (foe.cx - m.x) + Math.sin(f) * (foe.cy - m.y) < 0 : Math.sin(f) < 0) f += Math.PI;
    return { u, ...m, f, cols: clamp(Math.round(dist(p, q) / s.gap) + 1, Math.min(u.men.length, s.mounted ? 3 : 4), Math.max(1, Math.ceil(u.men.length / 2))) };
  });
}

/** The way each unit walks when you drag them along together: side by side, not all to one point. */
export function routes(units: Unit[], path: Pt[]): { u: Unit; path: Pt[] }[] {
  const x = units.reduce((s, u) => s + u.cx, 0) / units.length, y = units.reduce((s, u) => s + u.cy, 0) / units.length;
  return units.map((u) => ({ u, path: path.map((p) => ({ x: p.x + u.cx - x, y: p.y + u.cy - y })) }));
}
/** How wide and deep the unit stands in those files, for drawing its outline. */
export function footprint(s: { cols: number }, u: Unit): [number, number] { const g = STATS[u.kind].gap, n = u.men.length; return [Math.min(s.cols, n) * g, Math.ceil(n / s.cols) * g]; }
