// The battlefield. x runs left to right, y away from you, both in metres. Your hill is in the south, theirs is the north.
import { clamp, hash, rng, smooth } from './util.ts';

/** Where units may stand. */
export const FIELD = { x: 56, south: -88, north: 96 };
export const HILL = { x: 0, y: -50, r: 44, h: 7 };
/** In the trees horses are slow and arrows get caught. */
export const WOODS = [{ x: -44, y: -4, r: 14 }, { x: 43, y: 33, r: 14 }];
export const STREAM_W = 3.4;
export const ROAD_W = 2.2;

// The look files repeat these two in shader code (GLSL_LAND), so change both.
export const streamY = (x: number) => 9 + 6 * Math.sin(x / 24) + 2.5 * Math.sin(x / 10 + 1);
export const roadX = (y: number) => 9 * Math.sin(y / 31) + 3;
export const GLSL_LAND = `
float streamY(float x){return 9.+6.*sin(x/24.)+2.5*sin(x/10.+1.);}
float roadX(float y){return 9.*sin(y/31.)+3.;}
float streamD(vec2 p){float s=6./24.*cos(p.x/24.)+.25*cos(p.x/10.+1.);return abs(p.y-streamY(p.x))/sqrt(1.+s*s);}
float roadD(vec2 p){float s=9./31.*cos(p.y/31.);return abs(p.x-roadX(p.y))/sqrt(1.+s*s);}
`;
/** Metres from the middle of the stream / the road. */
export const streamD = (x: number, y: number) => Math.abs(y - streamY(x)) / Math.hypot(1, 0.25 * Math.cos(x / 24) + 0.25 * Math.cos(x / 10 + 1));
export const roadD = (x: number, y: number) => Math.abs(x - roadX(y)) / Math.hypot(1, (9 / 31) * Math.cos(y / 31));

const mound = (d: number, r: number) => { const t = clamp(1 - d / r, 0, 1); return t * t * (3 - 2 * t); };
export function height(x: number, y: number): number {
  let h = HILL.h * Math.min(1, 1.25 * mound(Math.hypot(x - HILL.x, (y - HILL.y) * 1.15), HILL.r));
  h += 3.2 * mound(Math.hypot(x - 34, y - 58), 24) + 2.4 * mound(Math.hypot(x + 30, y - 66), 26);
  h += 0.35 * Math.sin(x / 9 + 2) * Math.cos(y / 11);
  // the land climbs away at the sides and behind their camp
  h += 11 * smooth(60, 108, Math.abs(x)) * (0.7 + 0.5 * Math.sin(y / 23 + (x > 0 ? 2 : 0))) + 14 * smooth(108, 165, y);
  h += 9 * smooth(96, 140, -y);
  return h * smooth(1.5, 9, streamD(x, y)) - 0.7 * (1 - smooth(STREAM_W * 0.4, STREAM_W * 1.3, streamD(x, y)));
}
export const inStream = (x: number, y: number) => Math.abs(y - streamY(x)) < STREAM_W * 1.2 && streamD(x, y) < STREAM_W;
export const inWoods = (x: number, y: number) => WOODS.some((w) => (x - w.x) ** 2 + (y - w.y) ** 2 < w.r * w.r);

/** What stands about: placed by hand in groups, never scattered evenly. `s` is size, `v` picks a variant. */
export type Prop = { kind: 'pine' | 'sakura' | 'rock' | 'torii' | 'house' | 'flag' | 'stake' | 'lantern'; x: number; y: number; s: number; f: number; v: number; side?: 0 | 1 };
export const PROPS: Prop[] = [];
{
  const r = rng(11);
  const put = (kind: Prop['kind'], x: number, y: number, s = 1, f = r() * 6.3, side?: 0 | 1) => PROPS.push({ kind, x, y, s, f, v: r(), side });
  const grove = (kind: 'pine' | 'sakura', cx: number, cy: number, rad: number, n: number, s = 1) => {
    const got: [number, number][] = [];
    for (let i = 0; i < n * 14 && got.length < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (got.some(([p, q]) => (p - x) ** 2 + (q - y) ** 2 < 18 * s * s) || streamD(x, y) < 5 || roadD(x, y) < 5) continue;
      got.push([x, y]);
      put(kind, x, y, s * (0.8 + r() * 0.5));
    }
  };
  for (const w of WOODS) grove('pine', w.x, w.y, w.r - 1, 17);
  grove('sakura', -50, -62, 9, 5, 1.1); grove('sakura', 51, -40, 7, 4, 1.15); grove('sakura', 52, 74, 8, 5);
  for (const [x, y, rad, n] of [[-76, -34, 13, 12], [-78, 30, 15, 15], [-72, 70, 12, 11], [77, -72, 14, 13], [79, -6, 14, 13], [78, 58, 13, 12], [-30, 118, 13, 9], [34, 121, 14, 10], [-60, 104, 10, 8], [62, 106, 10, 8], [-52, -104, 14, 12], [44, -106, 14, 12], [-98, 0, 15, 12], [98, 30, 15, 12], [-96, 74, 14, 10], [98, -44, 14, 10]] as const) grove('pine', x, y, rad, n, 1.1);
  for (const [x, y, s] of [[-24, -14, 1.3], [-21.5, -15.5, 0.7], [27, -8, 1], [29, -6.5, 1.5], [-52, 42, 1.4], [-49, 44, 0.8], [18, 42, 0.8], [50, 2, 1.2], [-36, 84, 1.2], [12, -78, 1]] as const) put('rock', x, y, s);
  for (const x of [-34, -20, -8, 7, 22, 40, 52, -50]) for (const k of [-1, 1]) if (hash(x, k) > 0.35) put('rock', x + k * 2.3, streamY(x + k * 2.3) + k * 3.7, 0.55 + hash(x) * 0.5);
  put('torii', roadX(-72), -72, 1, Math.PI / 2);
  for (const [x, y, f] of [[-66, 52, 0.2], [-72, 45, 1.4], [-64, 61, 0.4], [68, 14, 1.7], [73, 22, 0.1]] as const) put('house', x, y, 1, f);
  for (const x of [-20, -12, 14, 22]) put('flag', x, -66 - Math.abs(x) * 0.12, 1, Math.PI / 2, 0);
  for (const x of [-40, -28, -16, 16, 28, 40]) put('flag', x, 98 + hash(x) * 3, 1.1, -Math.PI / 2, 1);
  for (const x of [-26, -21.5, -17, 17, 21.5, 26]) put('stake', x, -24 - Math.abs(x) * 0.1, 1, Math.PI / 2);
  for (const [x, y] of [[-9, -72], [15, -72], [-30, -47], [31, -47]]) put('lantern', x, y);
}
/** Props a man walks round. */
export const SOLID = PROPS.filter((p) => (p.kind === 'pine' || p.kind === 'sakura' || p.kind === 'rock') && Math.abs(p.x) < FIELD.x + 2 && p.y > FIELD.south && p.y < FIELD.north);
