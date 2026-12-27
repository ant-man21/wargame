// Makes up battlefields. A place is a recipe: the same words each time, a new map for every seed.
// To add one: a line in PlaceId, a recipe below, and a battle that's fought there (battles.ts).
import { type Hill, type Land, type Prop, type PropKind, type Season, ground, lay, roadD, roadX, streamD, streamY, land } from './land.ts';
import { clamp, hash, rng } from './util.ts';

export type PlaceId = 'meadow' | 'bridges' | 'hill' | 'forest' | 'village' | 'raid' | 'pass' | 'stockade' | 'fort' | 'shrine' | 'column' | 'castle';
/** Places you can't choose on the road: `march` is where you wait for his army before a battle. */
export type Ground = PlaceId | 'march';

/** The castle on the skyline, by how many battles you've won. Nearer and bigger each time; the last is the castle itself. */
export const NEARER = [{ y: 285, s: 0.38 }, { y: 258, s: 0.5 }, { y: 230, s: 0.66 }, { y: 200, s: 0.84 }, { y: 172, s: 1 }, { y: 134, s: 1.25 }];
const TREES: Record<Season, [PropKind, PropKind]> = { spring: ['pine', 'sakura'], summer: ['pine', 'oak'], autumn: ['pine', 'maple'], snow: ['snowpine', 'snowpine'], dusk: ['pine', 'pine'] };

type Kit = {
  r: () => number; between: (a: number, b: number) => number; side: () => 1 | -1;
  put: (kind: PropKind, x: number, y: number, s?: number, f?: number, side?: 0 | 1) => void;
  /** Trees in a round patch. `k` 0 the usual kind, 1 the season's own, between: some of each. */
  grove: (x: number, y: number, rad: number, n: number, k?: number, s?: number) => void;
  /** The same, in the way of horses and arrows. */
  wood: (x: number, y: number, rad: number, k?: number) => void;
  rocks: (n: number) => void;
};
type Recipe = { seasons: Season[]; line?: number; ground: (k: Kit, l: Land) => void; dress?: (k: Kit, l: Land) => void };

const brook = (k: Kit, at: number, w = 3.4, deep = false): Land['stream'] => ({ at, slope: k.between(-0.16, 0.16), a: k.between(3, 6.5), p: k.between(19, 28), q: k.between(0, 6), b: k.between(1, 2.4), pb: k.between(9, 13), qb: k.between(0, 6), w, deep });
const rise = (k: Kit, y0: number, y1: number, n: number): Hill[] => Array.from({ length: n }, (_, i) => ({ x: (i % 2 ? 1 : -1) * k.between(18, 44), y: k.between(y0, y1), r: k.between(20, 28), h: k.between(1.8, 3.6) }));

/** Logs from side to side at `y`, but for the gate and the gaps. */
const palisade = (k: Kit, l: Land, y: number) => { for (let x = -92; x < 92; x += 4) if (l.gaps.every((g) => Math.abs(x + 2 - g.x) > g.w / 2 + (g.hp ? 2.6 : 1.4))) k.put('fence', x + 2, y, 1, Math.PI / 2); for (const g of l.gaps) if (g.hp) { k.put('fgate', g.x, y, 1, Math.PI / 2); k.put('door', g.x, y, 0.8, Math.PI / 2); } else for (const s of [-1, 1]) k.put('stake', g.x + s * (g.w / 2 + 1), y, 0.8, Math.PI / 2); };

const RECIPES: Record<Ground, Recipe> = {
  // a long road at sundown, and trees on both sides that you could wait in
  march: { seasons: ['dusk'], line: 99, ground: (k, l) => { l.road = { at: k.between(-6, 6), a: k.between(4, 7), p: k.between(32, 40), q: k.between(0, 6) }; l.hills = [{ x: k.side() * k.between(34, 44), y: k.between(-30, 30), r: 27, h: k.between(3.5, 5.5) }, ...rise(k, -70, 70, 2)]; }, dress: (k) => { for (const s of [-1, 1]) for (const y of [-68, -40, -12, 16, 44, 72]) if (k.r() > 0.22) k.wood(roadX(y) + s * k.between(26, 35), y + k.between(-6, 6), k.between(10, 14), 0.3); else k.grove(roadX(y) + s * k.between(30, 38), y, 7, 3, 0.5); for (const y of [-30, 34]) k.put('torii', roadX(y), y, 0.8, Math.PI / 2); k.rocks(6); } },
  // open ground, a brook you can wade, a wood or two to hide a flank in
  meadow: { seasons: ['spring', 'summer'], ground: (k, l) => { l.stream = brook(k, k.between(6, 16)); l.hills = [{ x: k.between(-16, 16), y: -50, r: 40, h: k.between(2.5, 4) }, ...rise(k, 46, 70, 2)]; }, dress: (k) => { const s = k.side(); k.wood(s * k.between(38, 46), k.between(-14, 0), 13, 0.3); k.wood(-s * k.between(36, 46), k.between(30, 44), 12, 0.3); k.grove(-s * 50, -60, 9, 5, 1, 1.1); k.grove(s * 51, -42, 7, 4, 1, 1.1); k.rocks(9); } },
  // too deep to wade: whoever holds the bridges holds the river
  bridges: { seasons: ['spring', 'summer', 'autumn'], ground: (k, l) => { l.stream = { ...brook(k, k.between(2, 9), 6.4, true)!, slope: k.between(-0.1, 0.1) }; const s = k.side(), a = s * k.between(20, 30), b = -s * k.between(18, 32); l.gaps = [{ x: a, w: 10, hp: 0 }, { x: b, w: 10, hp: 0 }]; l.road = { at: a, a: 0.01, p: 30, q: 0 }; l.hills = [{ x: k.between(-20, 20), y: -52, r: 38, h: k.between(3, 5) }, ...rise(k, 48, 68, 2)]; l.line = Math.min(...Array.from({ length: 29 }, (_, i) => streamAt(l, (i - 14) * 4))) - 9; }, dress: (k, l) => { for (const g of l.gaps) k.put('bridge', g.x, streamY(g.x), 1, Math.PI / 2); k.wood(k.side() * k.between(40, 48), k.between(34, 48), 12, 0.6); k.grove(-50, -56, 9, 6, 1, 1.1); k.grove(50, -50, 9, 6, 1, 1.1); k.rocks(8); } },
  // your hill, everybody else's problem
  hill: { seasons: ['spring', 'autumn', 'summer'], ground: (k, l) => { l.stream = brook(k, k.between(6, 14)); l.hills = [{ x: k.between(-10, 10), y: -50, r: k.between(40, 47), h: k.between(6.5, 8.5), flat: k.between(1, 1.25) }, ...rise(k, 54, 70, 2)]; }, dress: (k, l) => { const s = k.side(), h = l.hills[0]; k.wood(s * k.between(40, 46), k.between(-8, 2), 13, 0.4); k.wood(-s * k.between(38, 46), k.between(26, 40), 14, 0.4); k.grove(-s * 50, -62, 9, 5, 1, 1.1); k.grove(s * 51, -40, 7, 4, 1, 1.15); k.put('torii', roadX(-72), -72, 1, Math.PI / 2); for (const x of [-26, -21.5, -17, 17, 21.5, 26]) k.put('stake', h.x + x, -24 - Math.abs(x) * 0.1, 1, Math.PI / 2); k.rocks(10); } },
  // one road, trees on both sides, and no telling who's in them
  forest: { seasons: ['autumn', 'summer', 'snow'], line: -26, ground: (k, l) => { l.road = { at: k.between(-6, 6), a: k.between(5, 9), p: k.between(26, 36), q: k.between(0, 6) }; l.hills = rise(k, -40, 60, 3); }, dress: (k) => { for (const s of [-1, 1]) for (const y of [-62, -34, -6, 22, 50]) if (k.r() > 0.12) k.wood(roadX(y) * 0.5 + s * k.between(36, 46), y + k.between(-6, 6), k.between(12, 16), 0.55); k.grove(roadX(74) + 16, 78, 8, 6, 0.5); k.rocks(9); } },
  // flooded fields, then houses, then them
  village: { seasons: ['summer', 'autumn'], ground: (k, l) => { l.road = { at: k.between(-4, 4), a: 3, p: 40, q: k.between(0, 6) }; l.hills = [{ x: k.between(-14, 14), y: -56, r: 38, h: k.between(2.5, 4) }]; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (k.r() > 0.15) l.wet.push({ x: s * (13 + i * 17.5) + l.road.at, y: 1 + j * 14, w: 16, d: 12.5 }); }, dress: (k, l) => { const at = l.road.at; for (const [x, y] of [[-17, 38], [16, 37], [-25, 52], [24, 53], [-16, 66], [17, 68], [-38, 44], [38, 62]]) if (k.r() > 0.1) k.put('house', at + x + k.between(-2, 2), y + k.between(-2, 2), 1.1, (k.r() > 0.5 ? 0 : Math.PI / 2) + k.between(-0.15, 0.15)); for (const w of l.wet) k.put('paddy', w.x, w.y, 1, Math.PI / 2); k.wood(k.side() * k.between(42, 48), k.between(-24, -12), 11, 0.6); k.put('torii', roadX(27), 27, 0.9, Math.PI / 2); k.grove(at - 46, 74, 8, 5, 1); k.grove(at + 48, 34, 7, 4, 1); k.rocks(6); } },
  // they come for your camp at sundown, from everywhere
  raid: { seasons: ['dusk'], line: -30, ground: (k, l) => { l.hills = [{ x: k.between(-8, 8), y: -56, r: 40, h: 2.6 }, ...rise(k, 20, 60, 3)]; l.stream = null; }, dress: (k) => { for (const [x, y] of [[-15, -74], [0, -80], [15, -75], [-30, -80], [31, -79]]) k.put('tent', x + k.between(-1, 1), y, 1, Math.PI / 2 + k.between(-0.2, 0.2)); for (const [x, y] of [[-7, -68], [9, -69], [-24, -70], [25, -70]]) k.put('fire', x, y); for (const x of [-22, 0, 22]) k.put('maku', x, -84, 1, Math.PI / 2); for (const x of [-20, -16, 16, 20]) k.put('stake', x, -25, 1, Math.PI / 2); const s = k.side(); k.wood(s * k.between(42, 48), k.between(0, 16), 13, 0); k.wood(-s * k.between(42, 48), k.between(24, 40), 13, 0); k.rocks(9); } },
  // a cold climb between two mountains, with their guns at the top
  pass: { seasons: ['snow', 'snow', 'autumn'], line: -34, ground: (k, l) => { l.hills = [{ x: -70, y: k.between(-10, 20), r: 40, h: 15, flat: 0.45 }, { x: 70, y: k.between(0, 30), r: 40, h: 15, flat: 0.45 }, { x: k.between(-10, 10), y: 52, r: 48, h: k.between(5, 6.5) }]; l.road = { at: k.between(-5, 5), a: k.between(5, 9), p: k.between(22, 30), q: k.between(0, 6) }; }, dress: (k) => { for (const s of [-1, 1]) { k.wood(s * k.between(42, 47), k.between(-30, -16), 10); k.wood(s * k.between(43, 47), k.between(16, 34), 9); } for (const x of [-24, -12, 12, 24]) k.put('stake', x, 34 + k.between(-1, 1), 1, -Math.PI / 2); k.rocks(16); } },
  // logs across the road, a gate in the middle and a place where they ran out of logs
  stockade: { seasons: ['summer', 'autumn', 'snow'], line: -28, ground: (k, l) => { l.wall = 22; const s = k.side(), g = k.between(-8, 8); l.gaps = [{ x: g, w: 7, hp: 120 }, { x: s * k.between(31, 38), w: 8, hp: 0 }]; l.road = { at: g, a: 0.01, p: 30, q: 0 }; l.hills = [{ x: k.between(-12, 12), y: -50, r: 38, h: k.between(3, 5) }, { x: 0, y: 62, r: 50, h: 4 }]; }, dress: (k, l) => { palisade(k, l, 22); for (const x of [-16, 17]) k.put('lookout', l.gaps[0].x + x, 27, 1, -Math.PI / 2); for (const [x, y] of [[-20, 46], [21, 48], [-9, 62], [12, 63]]) k.put('tent', x + k.between(-2, 2), y, 1, -Math.PI / 2); k.put('fire', l.gaps[0].x * 0.4 + 4, 42); for (const x of [-22, 22]) k.put('cart', x, 37, 1, k.between(-0.5, 0.5)); const s = k.side(); k.wood(s * k.between(42, 47), k.between(-20, -8), 12, 0.6); k.wood(-s * k.between(42, 47), k.between(-4, 4), 11, 0.6); k.grove(-46, 74, 8, 6, 0.4); k.grove(46, 70, 8, 6, 0.4); k.rocks(9); } },
  // the same logs, but this time you're behind them
  fort: { seasons: ['autumn', 'summer', 'dusk'], line: -19, ground: (k, l) => { l.wall = -14; l.holder = 0; const s = k.side(), g = k.between(-8, 8); l.gaps = [{ x: g, w: 7, hp: 170 }, { x: s * k.between(29, 36), w: 9, hp: 0 }]; l.road = { at: g, a: 0.01, p: 30, q: 0 }; l.hills = [{ x: 0, y: -50, r: 48, h: 4 }, ...rise(k, 34, 66, 3)]; }, dress: (k, l) => { palisade(k, l, -14); for (const x of [-15, 16]) k.put('lookout', l.gaps[0].x + x, -19.5, 1, Math.PI / 2); for (const [x, y] of [[-28, -72], [28, -73], [-14, -80], [15, -79]]) k.put('tent', x, y, 1, Math.PI / 2); for (const x of [-20, 20]) k.put('fire', x, -64); k.put('maku', 0, -84, 1, Math.PI / 2); for (const x of [-24, -12, 12, 24]) k.put('stake', x, -7, 1, Math.PI / 2); const s = k.side(); k.wood(s * k.between(40, 46), k.between(14, 26), 13, 0.5); k.wood(-s * k.between(40, 46), k.between(34, 48), 12, 0.5); k.rocks(10); } },
  // older than anybody's quarrel
  shrine: { seasons: ['autumn', 'spring', 'snow'], line: -22, ground: (k, l) => { l.road = { at: 0, a: k.between(2, 4), p: 30, q: k.between(0, 6) }; l.hills = [{ x: 0, y: -42, r: 34, h: k.between(4, 5.5) }, ...rise(k, 30, 64, 3)]; }, dress: (k) => { k.put('shrine', 0, -58, 1, Math.PI / 2); for (const [y, s] of [[-14, 1], [-22, 0.94], [-30, 0.88]]) k.put('torii', 0, y, s, Math.PI / 2); for (const y of [-26, -34, -42]) for (const s of [-1, 1]) k.put('lantern', s * 6.5, y, 1, 0); const s = k.side(); k.grove(-26, -62, 9, 7, 0.7, 1.1); k.grove(27, -64, 9, 7, 0.7, 1.1); k.wood(s * k.between(38, 45), k.between(2, 14), 14, 0.7); k.wood(-s * k.between(38, 45), k.between(20, 34), 14, 0.7); k.rocks(9); } },
  // their baggage on a road between wet fields, and him in the middle of it
  column: { seasons: ['spring', 'summer', 'autumn'], line: -26, ground: (k, l) => { l.road = { at: k.between(-8, 8), a: k.between(3, 6), p: 34, q: k.between(0, 6) }; l.hills = [{ x: k.between(-16, 16), y: -54, r: 40, h: k.between(5, 7) }, ...rise(k, 50, 76, 2)]; const s = k.side(); for (let j = 0; j < 2; j++) l.wet.push({ x: s * k.between(30, 34), y: -2 + j * 15, w: 16, d: 12.5 }); }, dress: (k, l) => { for (const w of l.wet) k.put('paddy', w.x, w.y, 1, Math.PI / 2); for (const y of [24, 33, 50, 60]) k.put('cart', roadX(y) + k.side() * 4.6, y, 1, Math.PI / 2 + k.between(-0.3, 0.3)); k.put('maku', roadX(48), 56, 1, -Math.PI / 2); const s = k.side(); k.wood(s * k.between(40, 46), k.between(20, 34), 12, 0.5); k.grove(-44, 66, 8, 6, 0.6); k.grove(42, 72, 8, 6, 0.6); k.rocks(10); } },
  // the end of the road
  castle: { seasons: ['spring', 'autumn', 'snow'], line: -40, ground: (k, l) => { l.wall = 38; const s = k.side(), g = k.between(-8, 8); l.gaps = [{ x: g, w: 9, hp: 260 }, { x: s * k.between(32, 38), w: 9, hp: 0 }]; l.road = { at: g, a: 0.01, p: 30, q: 0 }; l.hills = [{ x: k.between(-10, 10), y: -54, r: 40, h: k.between(3, 5) }, { x: 0, y: 92, r: 74, h: 5 }]; }, dress: (k, l) => {
    const [gate, breach] = l.gaps; for (let x = -92; x < 92; x += 4) if (Math.abs(x + 2 - gate.x) > gate.w / 2 + 3.4 && Math.abs(x + 2 - breach.x) > breach.w / 2 + 1.6) k.put('wall', x + 2, 38, 1, Math.PI / 2);
    k.put('gate', gate.x, 38, 1, Math.PI / 2); k.put('door', gate.x, 38, 1, Math.PI / 2); for (const s of [-1, 1]) { k.put('rock', breach.x + s * 6, 37 + s, 1.4); k.put('rock', breach.x + s * 4.9, 39.6, 0.9); }
    for (const x of [-54, 54]) k.put('tower', x, 40, 1, Math.PI / 2); for (const [x, y] of [[-34, 74], [36, 78], [-44, 58]]) k.put('house', x, y, 1.2, k.between(-0.1, 0.1)); k.grove(-24, 84, 6, 4, 1); k.grove(25, 62, 5, 3, 1); k.grove(-50, -56, 9, 6, 1, 1.1); k.grove(50, -50, 9, 6, 1, 1.1); k.wood(k.side() * 45, -8, 10, 0.5); k.rocks(5); } },
};
const streamAt = (l: Land, x: number) => { const s = l.stream!; return s.at + s.slope * x + s.a * Math.sin(x / s.p + s.q) + s.b * Math.sin(x / s.pb + s.qb); };

/** Makes the map and puts it down. `step`: battles won so far, which is how near the castle stands. `season` if it's already settled. */
export function place(id: Ground, seed: number, step: number, season?: Season): Land {
  const r = rng(seed * 6151 + 17); for (let i = 0; i < 4; i++) r();
  const between = (a: number, b: number) => a + (b - a) * r(), side = () => (r() < 0.5 ? 1 : -1) as 1 | -1, recipe = RECIPES[id], props: Prop[] = [];
  const l: Land = { seed: (seed * 37 + id.length * 11) % 500, season: season ?? recipe.seasons[Math.floor(r() * recipe.seasons.length)], line: recipe.line ?? -20, hills: [], woods: [], wet: [], stream: null, road: { at: between(-5, 8), a: between(5, 10), p: between(26, 36), q: between(0, 6) }, wall: null, holder: 1, gaps: [], props };
  const put: Kit['put'] = (kind, x, y, s = 1, f = r() * 6.3, who) => { props.push({ kind, x, y, s, f, v: r(), side: who }); };
  const grove: Kit['grove'] = (cx, cy, rad, n, k = 0, s = 1) => {
    const got: [number, number][] = [];
    for (let i = 0; i < n * 14 && got.length < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (got.some(([p, q]) => (p - x) ** 2 + (q - y) ** 2 < 18 * s * s) || streamD(x, y) < (l.stream?.w ?? 0) + 1.8 || roadD(x, y) < 5) continue;
      if (l.wall !== null && Math.abs(y - l.wall) < 5) continue;
      if (l.wet.some((w) => Math.abs(x - w.x) < w.w / 2 + 1 && Math.abs(y - w.y) < w.d / 2 + 1)) continue;
      got.push([x, y]); put(TREES[l.season][r() < k ? 1 : 0], x, y, s * (0.8 + r() * 0.5));
    }
  };
  const kit: Kit = { r, between, side, put, grove, wood: (x, y, rad, k = 0) => { l.woods.push({ x, y, r: rad }); grove(x, y, rad - 1, Math.round((rad * rad) / 11.5), k); }, rocks: (n) => { for (let i = 0; i < n; i++) { const x = between(-54, 54), y = between(-80, 90); if (streamD(x, y) > (l.stream?.w ?? 0) + 1 && roadD(x, y) > 4 && (l.wall === null || Math.abs(y - l.wall) > 5)) { put('rock', x, y, between(0.7, 1.5)); if (r() > 0.5) put('rock', x + 2.4, y - 1.4, 0.6); } } if (l.stream) for (let i = 0; i < 14; i++) { const x = between(-56, 56); if (l.gaps.every((g) => Math.abs(g.x - x) > g.w)) put('rock', x, streamY(x) + side() * (l.stream.w + 0.4), between(0.5, 1)); } } };
  // the castle has a hill of its own, wide enough to stand on. It's part of the ground, so nothing hangs in the air
  const c = NEARER[clamp(step, 0, 5)], home = id === 'castle', cx = home ? 0 : between(6, 30);
  recipe.ground(kit, l); if (!home) l.hills.push({ x: cx, y: c.y, r: 100 * c.s, h: 8 + 11 * c.s, flat: 1.5 }); lay(l); recipe.dress?.(kit, l);
  // ---- all round it: trees up the slopes, their banners, the mountain and the castle
  {
    for (const s of [-1, 1]) for (let y = -100; y < 112; y += 34) { grove(s * between(74, 80), y + between(-7, 7), 13, 9, 0.25, 1.1); if (r() > 0.45) grove(s * between(94, 102), y + 16 + between(-7, 7), 12, 6, 0.2, 1.1); }
    for (const x of [-58, -30, 32, 60]) if (l.wall === null) grove(x + between(-5, 5), between(108, 120), 11, 7, 0.2);
    for (const x of [-40, -28, -16, 16, 28, 40]) if (l.wall === null) put('flag', x, 98 + hash(x) * 3, 1.1, -Math.PI / 2, 1);
    for (const x of [-30, -10, 12, 32]) if (l.wall !== null) put('flag', x, 41, 0.9, -Math.PI / 2, 1);
  }
  props.push({ kind: 'castle', x: cx, y: c.y, s: c.s, f: -Math.PI / 2, v: 0.5, side: 1, h: ground(cx, c.y) + 3.2 * c.s });
  if (!home) for (let i = 0; i < 26; i++) { const a = -Math.PI * between(-0.08, 1.08), d = c.s * between(27, 52), x = cx + Math.cos(a) * d * 1.15, y = c.y + Math.sin(a) * d * 0.62; props.push({ kind: TREES[l.season][r() < 0.25 ? 1 : 0], x, y, s: c.s * between(0.8, 1.25), f: r() * 6, v: r() }); }
  for (let i = 0; i < 4; i++) { const y = between(300, 430), a = side() * between(0.25, 0.75) * y; props.push({ kind: 'ridge', x: a, y, s: between(1.1, 2), f: r() * 6, v: r(), h: between(22, 40) }); }
  props.push({ kind: 'fuji', x: -between(70, 190), y: 760, s: 1.05, f: 0, v: 0.5, h: -4 });
  return land;
}
