// Turns what the finger drew into places for units. Used both to show the plan and to give the order.
import { STATS } from './units.ts';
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

/** A line drawn on the ground: every unit takes its share of it, in the order they already stand. It may bend. */
export function drawn(units: Unit[], path: Pt[], foes: Unit[]): Spot[] {
  if (!units.length || path.length < 2) return [];
  const a = path[0], z = path[path.length - 1];
  const line = units.length === 1 ? [a, z] : path; // one unit is always straight
  const at: number[] = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + dist(line[i - 1], line[i]));
  const len = at[at.length - 1] || 1;
  const point = (d: number): Pt => { let i = 1; while (i < line.length - 1 && at[i] < d) i++; const t = clamp((d - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1); return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, y: line[i - 1].y + (line[i].y - line[i - 1].y) * t }; };
  const dx = z.x - a.x, dy = z.y - a.y;
  const row = [...units].sort((p, q) => (p.cx - q.cx) * dx + (p.cy - q.cy) * dy);
  const share = row.map((u) => STATS[u.kind].cols * STATS[u.kind].gap), all = share.reduce((s, w) => s + w, 0);
  let d = 0;
  return row.map((u, i) => {
    const s = STATS[u.kind], w = (share[i] / all) * len, pad = units.length > 1 ? Math.min(1.2, w * 0.1) : 0, p = point(d + pad), q = point(d + w - pad);
    d += w;
    const mid = inField({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }), foe = nearest(mid, foes);
    let f = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    // they always face the enemy, whichever way you drew it
    if (foe ? Math.cos(f) * (foe.cx - mid.x) + Math.sin(f) * (foe.cy - mid.y) < 0 : Math.sin(f) < 0) f += Math.PI;
    return { u, ...mid, f, cols: clamp(Math.round(dist(p, q) / s.gap) + 1, Math.min(u.men.length, s.horse ? 3 : 4), Math.max(1, Math.ceil(u.men.length / 2))) };
  });
}

/** Dragged from the unit to a place: the same shape over there, turned to the nearest enemy. */
export function moved(units: Unit[], to: Pt, foes: Unit[]): Spot[] {
  const c = { x: units.reduce((s, u) => s + u.cx, 0) / units.length, y: units.reduce((s, u) => s + u.cy, 0) / units.length };
  return units.map((u) => {
    const p = inField({ x: to.x + u.cx - c.x, y: to.y + u.cy - c.y }), foe = nearest(p, foes);
    return { u, ...p, f: foe ? Math.atan2(foe.cy - p.y, foe.cx - p.x) : u.f, cols: u.cols };
  });
}
