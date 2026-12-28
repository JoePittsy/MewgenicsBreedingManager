import type { ConditionGroup } from './conditions';
import type { Ratings } from './ratings';
import { DEFAULT_POINTS, type SimplePoints } from './simplePoints';
import type { StatBasis } from './statBasis';
import { DEFAULT_WEIGHTS, type Weights } from './weights';

/** Extra points of the player's own, for cats that meet some conditions. */
export interface Rule extends ConditionGroup {
  id: string;
  name: string;
  points: number;
  isOn: boolean;
}

/** How Detailed scoring works out its points. */
export interface DetailedSetup {
  basis: StatBasis;
  weights: Weights;
  ratings: Ratings;
  rules: readonly Rule[];
  /** Only cats that meet these are listed. */
  filter: ConditionGroup & { isOn: boolean };
  /** Leave out cats from rooms that are not in scope. */
  hidesOthers: boolean;
}

/** How Simple scoring works out its points. */
export interface SimpleSetup {
  points: SimplePoints;
  /** By trait key. */
  traits: Readonly<Record<string, number>>;
  /** Scores below this stand out in the list. */
  lowScore: number;
}

/** Everything about how the player wants cats to be scored. */
export interface ScoringProfile {
  id: string;
  name: string;
  /** Rooms whose cats are in scope, or null for the whole house. */
  rooms: readonly string[] | null;
  /** Leave cats out until they have grown up. */
  skipsKittens: boolean;
  detailed: DetailedSetup;
  simple: SimpleSetup;
}

export const DEFAULT_PROFILE: ScoringProfile = {
  id: 'main',
  name: 'My scoring',
  rooms: null,
  skipsKittens: false,
  detailed: {
    basis: 'birth',
    weights: DEFAULT_WEIGHTS,
    ratings: {},
    rules: [],
    filter: { isOn: true, match: 'all', conditions: [] },
    hidesOthers: false,
  },
  simple: { points: DEFAULT_POINTS, traits: {}, lowScore: 12 },
};
