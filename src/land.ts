// The battlefield under everybody's feet. x runs left to right, y away from you, both in metres. You're in the south.
// places.ts makes them up; `lay` puts one down, and from then on everybody asks `height`, `inWoods` and the rest about it.
import { clamp, smooth } from './util.ts';

/** Where units may stand. */
export const FIELD = { x: 56, south: -88, north: 96 };
export type Season = 'spring' | 'summer' | 'autumn' | 'snow' | 'dusk';
/** Rain spoils powder and bowstrings, and nothing burns. In fog nobody shoots or sees far. */
export type Sky = 'clear' | 'rain' | 'fog';
/** `flat` squashes it from north to south. */
export type Hill = { x: number; y: number; r: number; h: number; flat?: number };
export type Spot2 = { x: number; y: number; r: number };
/** A way over the river or through the wall, `w` metres wide. `hp`: it's a shut gate, and this is how much beating it takes. */
export type Gap = { x: number; w: number; hp: number; /** When the men it belongs to last walked through. */ ajar?: number };
/** A wavy line: y = at + slope x + a sin(x/p + q) + b sin(x/pb + qb). */
export type Wave = { at: number; slope: number; a: number; p: number; q: number; b: number; pb: number; qb: number };
export type PropKind = 'pine' | 'snowpine' | 'sakura' | 'maple' | 'oak' | 'rock' | 'torii' | 'house' | 'flag' | 'stake' | 'lantern' | 'bridge' | 'paddy' | 'wall' | 'gate' | 'door' | 'fence' | 'fgate' | 'lookout' | 'shrine' | 'cart' | 'tower' | 'tent' | 'maku' | 'fire' | 'rack' | 'barrel' | 'steed' | 'board' | 'castle' | 'fuji' | 'ridge';
/** What stands about. `s` is size, `v` picks a variant, `h` is how high it stands if not on the ground. */
export type Prop = { kind: PropKind; x: number; y: number; s: number; f: number; v: number; side?: 0 | 1; h?: number };
export type Land = {
  season: Season;
  /** Shifts the patches of grass and earth, so two maps never look alike. */
  seed: number;
  /** How far north you may stand before the battle starts. */
  line: number;
  hills: Hill[];
  /** In the trees horses are slow and arrows get caught. */
  woods: Spot2[];
  /** Flooded fields: slow going for everybody. */
  wet: { x: number; y: number; w: number; d: number }[];
  /** `w` is half its width. Nobody can wade through a deep one: they need a bridge. */
  stream: (Wave & { w: number; deep: boolean }) | null;
  /** x = at + a sin(y/p + q) */
  road: { at: number; a: number; p: number; q: number };
  /** A castle wall from side to side at this y. */
  wall: number | null;
  /** Whose wall it is. They can open the gates, and shoot from behind it. */
  holder: 0 | 1;
  /** Bridges, or gates and breaches. */
  gaps: Gap[];
  props: Prop[];
  /** Clear if nothing's said. */
  sky?: Sky;
};

export let land: Land;
const X0 = -230, Y0 = -150, STEP = 2, NX = 231, NY = 226, grid = new Float32Array(NX * NY);
export const ROAD_W = 2.2;

export function lay(l: Land): void {
  land = l;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) grid[j * NX + i] = shape(X0 + i * STEP, Y0 + j * STEP);
}

// The look files repeat these in shader code (GLSL_LAND), so change both.
export const streamY = (x: number) => { const s = land.stream; return s ? s.at + s.slope * x + s.a * Math.sin(x / s.p + s.q) + s.b * Math.sin(x / s.pb + s.qb) : 999; };
const lean = (x: number) => { const s = land.stream!; return Math.hypot(1, s.slope + (s.a / s.p) * Math.cos(x / s.p + s.q) + (s.b / s.pb) * Math.cos(x / s.pb + s.qb)); };
export const roadX = (y: number) => land.road.at + land.road.a * Math.sin(y / land.road.p + land.road.q);
export const GLSL_LAND = `
uniform vec4 uSa,uSb,uRo; uniform float uWide; uniform vec2 uOff;
float streamY(float x){return uSa.x+uSa.y*x+uSa.z*sin(x/uSa.w+uSb.x)+uSb.y*sin(x/uSb.z+uSb.w);}
float roadX(float y){return uRo.x+uRo.y*sin(y/uRo.z+uRo.w);}
float streamD(vec2 p){if(uWide<=0.)return 99.;float s=uSa.y+uSa.z/uSa.w*cos(p.x/uSa.w+uSb.x)+uSb.y/uSb.z*cos(p.x/uSb.z+uSb.w);return abs(p.y-streamY(p.x))/sqrt(1.+s*s);}
float roadD(vec2 p){float s=uRo.y/uRo.z*cos(p.y/uRo.z+uRo.w);return abs(p.x-roadX(p.y))/sqrt(1.+s*s);}
`;
/** Metres from the middle of the stream / the road. */
export const streamD = (x: number, y: number) => (land.stream ? Math.abs(y - streamY(x)) / lean(x) : 99);
export const roadD = (x: number, y: number) => Math.abs(x - roadX(y)) / Math.hypot(1, (land.road.a / land.road.p) * Math.cos(y / land.road.p + land.road.q));

const mound = (d: number, r: number) => { const t = clamp(1 - d / r, 0, 1); return t * t * (3 - 2 * t); };
function shape(x: number, y: number): number {
  let h = 0.35 * Math.sin(x / 9 + 2) * Math.cos(y / 11);
  for (const k of land.hills) h += k.h * Math.min(1, 1.25 * mound(Math.hypot(x - k.x, (y - k.y) * (k.flat ?? 1)), k.r));
  // the land climbs away at the sides and behind their camp
  h += 11 * smooth(60, 108, Math.abs(x)) * (0.7 + 0.5 * Math.sin(y / 23 + (x > 0 ? 2 : 0))) + 14 * smooth(108, 165, y) + 9 * smooth(96, 140, -y);
  const s = land.stream; if (!s) return h;
  const d = streamD(x, y); return h * smooth(s.w * 0.44, s.w + 5.6, d) - (s.deep ? 1.5 : 0.7) * (1 - smooth(s.w * 0.4, s.w * 1.3, d));
}
/** The ground itself, without bridges. */
export function ground(x: number, y: number): number {
  const a = clamp((x - X0) / STEP, 0, NX - 1.001), b = clamp((y - Y0) / STEP, 0, NY - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * NX + i;
  return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + NX] * (1 - u) + grid[k + NX + 1] * u) * v;
}
/** Half the length of a bridge over a river `w` wide each side of its middle, and how high its deck is `d` from there. */
export const span = (w: number) => w + 4;
export const deck = (d: number, w: number) => { const t = clamp(d / span(w), 0, 1); return 0.25 + 1.7 * (1 - t * t); };
/** How high a man's feet are. */
export function height(x: number, y: number): number {
  const s = land.stream; if (s?.deep) for (const g of land.gaps) if (Math.abs(x - g.x) < g.w / 2 + 0.4) { const d = Math.abs(y - streamY(g.x)); if (d < span(s.w)) return Math.max(ground(x, y), deck(d, s.w)); }
  return ground(x, y);
}
export const inStream = (x: number, y: number) => { const s = land.stream; return !!s && !s.deep && Math.abs(y - streamY(x)) < s.w * 1.6 && streamD(x, y) < s.w; };
export const inWoods = (x: number, y: number) => land.woods.some((w) => (x - w.x) ** 2 + (y - w.y) ** 2 < w.r * w.r);
export const inWet = (x: number, y: number) => land.wet.some((w) => Math.abs(x - w.x) < w.w / 2 && Math.abs(y - w.y) < w.d / 2);

/** What can't be crossed except at a gap: a deep river or a castle wall. Where its middle is, and how thick it is from there. */
export const barred = () => land.wall !== null || !!land.stream?.deep;
export const barY = (x: number) => land.wall ?? streamY(x);
export const thick = (x: number) => (land.wall !== null ? 1.5 : land.stream ? land.stream.w * lean(x) : 0);

/** How wide a thing is to a man walking round it. 0: he walks through. */
const ROUND: Partial<Record<PropKind, number>> = { pine: 0.5, snowpine: 0.5, sakura: 0.5, maple: 0.5, oak: 0.5, house: 3.2, tent: 2.4, tower: 3.4, lookout: 1.8, shrine: 4.6, cart: 1.6, fire: 0.9 };
/** Props a man walks round. */
export const solid = (): Spot2[] => land.props.flatMap((p) => { const r = p.kind === 'rock' ? 0.9 * p.s : (ROUND[p.kind] ?? 0) * (p.kind === 'house' || p.kind === 'tent' ? p.s : 1); return r && Math.abs(p.x) < FIELD.x + 2 && p.y > FIELD.south && p.y < FIELD.north ? [{ x: p.x, y: p.y, r }] : []; });
