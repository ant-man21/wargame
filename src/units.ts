// Everything you'd tune about the soldiers. Metres and seconds.
// Kinds are roles, not a time or a place: what they're called and how they look belongs to a campaign (campaign.ts).
export type Kind = 'spear' | 'guard' | 'sword' | 'bow' | 'ranger' | 'gun' | 'horse' | 'general' | 'giant';

export type Skill = {
  /** How long it lasts and how long until it can be used again. 0 secs: it stays on until switched off. */
  secs: number; rest: number;
};
export type Stat = {
  men: number;
  /** Between one man and the next in the ranks. */
  gap: number;
  speed: number; hp: number; atk: number; def: number; dmg: number; reach: number;
  /** Seconds between blows. */
  every: number;
  /** How much harder the first blow lands at a full run. */
  charge: number;
  morale: number;
  /** Body size, for shoving. */
  r: number;
  range?: number; ammo?: number; reload?: number; shot?: number;
  mounted?: boolean;
  /** In armour from head to foot: arrows from the front do half the harm. */
  plate?: boolean;
  skill: Skill;
};

export const STATS: Record<Kind, Stat> = {
  // spear wall: stand where they are, and nothing gets through the front. They do it by themselves when told to stay
  spear: { men: 72, gap: 1.5, speed: 4.4, hp: 100, atk: 44, def: 54, dmg: 27, reach: 3.1, every: 1.9, charge: 0.3, morale: 70, r: 0.5, skill: { secs: 0, rest: 0 } },
  // long blades and heavy armour: slow, but their wall stays up while they walk. The push drives men back
  guard: { men: 60, gap: 1.5, speed: 3.5, hp: 130, atk: 50, def: 54, dmg: 33, reach: 2.8, every: 1.9, charge: 0.2, morale: 86, r: 0.52, plate: true, skill: { secs: 10, rest: 35 } },
  // a wild charge: faster, harder, and they won't run while it lasts
  sword: { men: 72, gap: 1.5, speed: 5, hp: 115, atk: 62, def: 44, dmg: 33, reach: 1.8, every: 1.5, charge: 0.7, morale: 84, r: 0.5, skill: { secs: 12, rest: 40 } },
  // fire arrows: break their nerve
  bow: { men: 72, gap: 1.5, speed: 4.6, hp: 85, atk: 26, def: 22, dmg: 22, reach: 1.8, every: 1.8, charge: 0.1, morale: 58, r: 0.5, range: 66, ammo: 18, reload: 5.4, shot: 40, skill: { secs: 14, rest: 40 } },
  // archers with swords: they shoot until they're told to draw, or run out, and then they go in
  ranger: { men: 60, gap: 1.5, speed: 4.9, hp: 110, atk: 57, def: 42, dmg: 31, reach: 1.8, every: 1.5, charge: 0.7, morale: 82, r: 0.5, range: 62, ammo: 14, reload: 4.7, shot: 44, skill: { secs: 14, rest: 40 } },
  // fast volley: they load at more than twice the speed
  gun: { men: 60, gap: 1.5, speed: 4.2, hp: 85, atk: 24, def: 20, dmg: 22, reach: 1.8, every: 1.8, charge: 0.1, morale: 54, r: 0.5, range: 46, ammo: 14, reload: 9.5, shot: 95, skill: { secs: 12, rest: 45 } },
  horse: { men: 32, gap: 2.6, speed: 10.5, hp: 185, atk: 56, def: 42, dmg: 42, reach: 2.6, every: 1.5, charge: 2.2, morale: 74, r: 0.9, mounted: true, skill: { secs: 8, rest: 30 } },
  // steadies everyone near, and can call back men who ran
  general: { men: 16, gap: 2.7, speed: 9.8, hp: 270, atk: 66, def: 60, dmg: 44, reach: 2.6, every: 1.4, charge: 1.6, morale: 115, r: 0.9, mounted: true, skill: { secs: 3, rest: 45 } },
  giant: { men: 6, gap: 5.2, speed: 3.8, hp: 1500, atk: 70, def: 30, dmg: 105, reach: 4, every: 2.2, charge: 0.6, morale: 130, r: 1.9, skill: { secs: 3, rest: 40 } },
};
/** The ways to win a fight, as somebody on the other side would tell them apart: arrows and shot, riders, a wall of spears, and swords. */
export type Trick = 'shot' | 'horse' | 'wall' | 'blade';
export const shoots = (k: Kind) => STATS[k].range !== undefined;
/** Men side by side when nobody has said otherwise: about twice as wide as deep. */
export const files = (k: Kind, n: number) => (k === 'giant' ? n : Math.max(1, Math.round(Math.sqrt(n * 2))));
