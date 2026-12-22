import type { Stat } from '../model/stats';

/** What a group of kittens is bred for. */
export const GOAL_IDS = ['allRound', 'melee', 'ranged', 'magic'] as const;
export type GoalId = (typeof GOAL_IDS)[number];

/** How much each trait is wanted, by its key. Runs from 10 for a must to -10 for never. */
export type Wishes = Readonly<Record<string, number>>;

export const STRONGEST_WISH = 10;

export interface Goal {
  wishes: Wishes;
  /** Stats that count for more than the rest. */
  stats: readonly Stat[];
}

export type Goals = Readonly<Record<GoalId, Goal>>;

export const DEFAULT_GOALS: Goals = {
  allRound: { wishes: {}, stats: [] },
  melee: { wishes: {}, stats: ['STR', 'CON', 'SPD'] },
  ranged: { wishes: {}, stats: ['DEX', 'SPD', 'LCK'] },
  magic: { wishes: {}, stats: ['INT', 'CHA', 'DEX'] },
};
