// Everything you'd tune about the soldiers. Metres and seconds.
export type Kind = 'yari' | 'katana' | 'bow' | 'teppo' | 'cav' | 'general' | 'oni';

export type Skill = {
  name: string;
  /** How long it lasts and how long until it can be used again. 0 secs: it stays on until switched off. */
  secs: number; rest: number;
};
export type Stat = {
  name: string;
  men: number; cols: number;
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
  horse?: boolean;
  skill: Skill;
};

export const STATS: Record<Kind, Stat> = {
  yari: { name: 'Spears', men: 36, cols: 9, gap: 2, speed: 4.3, hp: 100, atk: 46, def: 52, dmg: 30, reach: 3.4, every: 1.7, charge: 0.3, morale: 66, r: 0.55, skill: { name: 'Spear wall', secs: 0, rest: 0 } },
  katana: { name: 'Swords', men: 32, cols: 8, gap: 2, speed: 4.8, hp: 115, atk: 66, def: 50, dmg: 40, reach: 1.9, every: 1.3, charge: 0.9, morale: 80, r: 0.55, skill: { name: 'Banzai', secs: 12, rest: 40 } },
  bow: { name: 'Bows', men: 32, cols: 8, gap: 2, speed: 4.5, hp: 85, atk: 28, def: 24, dmg: 26, reach: 1.9, every: 1.6, charge: 0.1, morale: 56, r: 0.55, range: 62, ammo: 16, reload: 4.4, shot: 40, skill: { name: 'Fire arrows', secs: 14, rest: 40 } },
  teppo: { name: 'Guns', men: 30, cols: 10, gap: 2, speed: 4.1, hp: 85, atk: 25, def: 22, dmg: 24, reach: 1.9, every: 1.7, charge: 0.1, morale: 52, r: 0.55, range: 44, ammo: 12, reload: 8, shot: 95, skill: { name: 'Fast volley', secs: 12, rest: 45 } },
  cav: { name: 'Cavalry', men: 18, cols: 6, gap: 3, speed: 10, hp: 190, atk: 58, def: 44, dmg: 46, reach: 2.7, every: 1.4, charge: 2.2, morale: 72, r: 1, horse: true, skill: { name: 'Charge', secs: 8, rest: 30 } },
  general: { name: 'General', men: 10, cols: 5, gap: 3, speed: 9.5, hp: 270, atk: 68, def: 62, dmg: 48, reach: 2.7, every: 1.3, charge: 1.6, morale: 110, r: 1, horse: true, skill: { name: 'Rally', secs: 3, rest: 45 } },
  oni: { name: 'Oni', men: 5, cols: 5, gap: 5.5, speed: 3.7, hp: 900, atk: 70, def: 32, dmg: 110, reach: 4, every: 2.2, charge: 0.6, morale: 120, r: 1.9, skill: { name: 'Roar', secs: 3, rest: 40 } },
};
export const shoots = (k: Kind) => STATS[k].range !== undefined;
