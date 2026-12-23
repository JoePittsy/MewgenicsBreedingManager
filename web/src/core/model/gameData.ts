import type { HouseStatValues } from './houseStats';
import type { StatValues } from './stats';

/** Names, effects and numbers that live in the game's files rather than in the save. */
export interface MutationInfo {
  /** Empty for the few that the game leaves unnamed. */
  name: string;
  effect: string;
  /** Null when it does not change any stats. */
  stats: StatValues | null;
  isDefect: boolean;
}

/** Something that pays off more on one route through the game than on another. See `core/adventure/routes`. */
export type Strength = 'holy' | 'area' | 'lingering' | 'ground';

export interface AbilityInfo {
  name: string;
  effect: string;
  /** What a passive does once upgraded. An upgraded active ability is a separate one, with a 2 after its id. */
  upgraded?: string;
  /** True when it belongs to no class. Kittens are more likely to inherit from a parent with class abilities. */
  isCollarless?: boolean;
  goodFor?: readonly string[];
  /** What a passive adds to the cat's stats, and what it adds instead once upgraded. */
  stats?: StatValues;
  upgradedStats?: StatValues;
}

export interface ItemInfo {
  name: string;
  effect: string;
  /** Added to the stats of a cat that wears it. Left out when it adds none. */
  stats?: StatValues;
  /** Ids of the sets it belongs to. `*` counts towards any set. */
  sets?: readonly string[];
}

/** Items that give a cat something extra when it wears enough of them. */
export interface ItemSet {
  name: string;
  effect: string;
  /** How many it takes. */
  pieces: number;
  stats?: StatValues;
}

/** The game shows each of these as a shape behind the item, and nothing behind any other. A curse hides the rarity. */
export const RARITIES = ['uncommon', 'rare', 'very rare', 'quest', 'side quest', 'cursed'] as const;

export type Rarity = (typeof RARITIES)[number];

/** What the Mewgenics wiki has on an item. */
export interface WikiItem {
  rarity?: Rarity;
  /** Where it goes, such as "Trinket". */
  slot: string;
  /** Empty if it only describes another form of the item. */
  text: string;
  /** The name of the file. */
  picture?: string;
}

export interface InjuryInfo {
  name: string;
  effect: string;
}

/** One way through the first act. The shares are of the kinds of enemy on it, from 0 to 1. */
export interface RouteInfo {
  id: string;
  /** Ids of the areas it goes through, in order. */
  areas: readonly string[];
  isHard: boolean;
  enemies: Record<'undead' | 'tiny' | 'lasting' | 'grounded', number>;
}

/** A part of the world that an adventure goes through. */
export interface AreaInfo {
  /** The name used in saves. */
  id: string;
  name: string;
  /** Where it comes in its act: 1 to 4. Left out for places that are not part of one. */
  chapter?: number;
  /** Ids of the areas that a party can carry on to. */
  next?: readonly string[];
  /** What a save has set once the player has opened it up. */
  flag?: string;
}

export interface ClassInfo {
  /** The name used in saves. */
  id: string;
  /** The name shown in the game. */
  name: string;
  /** Added to a cat's stats while it has this class. */
  bonuses: StatValues;
  /** Positions in `STATS` of the stats this class raises when it levels up. */
  growth: readonly number[];
}

export interface FurnitureInfo {
  name: string;
  /** Anything it does beyond its stats, which few pieces do. */
  effect?: string;
  /** Leaves out stats it does not change. */
  stats: Partial<HouseStatValues>;
}
