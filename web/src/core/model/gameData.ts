import type { StatValues } from './stats';

export interface MutationInfo {
  name: string;
  effect: string;
  stats: StatValues;
  isDefect: boolean;
}

export interface ClassInfo {
  name: string;
  /** Added to a cat's stats while it has this class. */
  bonuses: StatValues;
  /** Positions in `STATS` of the stats this class raises when it levels up. */
  growth: readonly number[];
}

/** Names, effects and numbers that live in the game's files rather than in the save. */
export interface GameData {
  /** By body part section, then mutation id. */
  mutations: Record<string, Record<number, MutationInfo>>;
  classes: readonly ClassInfo[];
}

export const NO_GAME_DATA: GameData = { mutations: {}, classes: [] };
