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

export interface AbilityInfo {
  name: string;
  effect: string;
  /** What a passive does once upgraded. An upgraded active ability is a separate one, with a 2 after its id. */
  upgraded?: string;
  /** True when it belongs to no class. Kittens are more likely to inherit from a parent with class abilities. */
  isCollarless?: boolean;
}

/** What the Mewgenics wiki has on an ability or a passive. */
export interface WikiAbility {
  /** The class it belongs to, or "Collarless". */
  className: string;
  /** What it costs, such as "3" or "All". Passives cost nothing. */
  mana?: string;
  /** Left out when it stays the same. */
  upgradedMana?: string;
  /** The name of the file. */
  picture?: string;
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
