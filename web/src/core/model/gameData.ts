import type { StatValues } from './stats';

export interface MutationInfo {
  name: string;
  effect: string;
  stats: StatValues;
  isDefect: boolean;
}

/** Names and effects that live in the game's files rather than in the save. */
export interface GameData {
  /** By body part section, then mutation id. */
  mutations: Record<string, Record<number, MutationInfo>>;
}

export const NO_GAME_DATA: GameData = { mutations: {} };
