import type { Cat } from '../model/cat';
import { sumStats } from '../model/stats';
import { isAgeless } from './age';

const HIGH_AGGRESSION = 0.66;

/** The player's limits for which cats stand out. */
export interface Thresholds {
  /** Go by stats at birth, or by the cat's Detailed score. */
  source: 'stats' | 'score';
  exceptionalTotal: number;
  donationTotal: number;
  donationTopStat: number;
  exceptionalScore: number;
  donationScore: number;
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  source: 'stats',
  exceptionalTotal: 40,
  donationTotal: 34,
  donationTopStat: 6,
  exceptionalScore: 20,
  donationScore: -5,
};

/** Decides which cats are worth keeping, and which have little to offer. */
export interface Grader {
  /** Worth keeping for breeding. */
  isExceptional(cat: Cat): boolean;
  /** Why a cat is exceptional, by its score if it went by that. */
  describeExceptional(cat: Cat): string;
  /** Why a cat has little to offer kittens. Empty when it is worth keeping. */
  donationReasons(cat: Cat): string[];
}

/** Cats without a score, such as those away on an adventure, are judged on their stats. */
export function makeGrader(limits: Thresholds, scores: ReadonlyMap<number, number> | null = null): Grader {
  const scoreOf = ({ key }: Cat) => (limits.source === 'score' ? scores?.get(key) : undefined);

  const isExceptional = (cat: Cat) => {
    const score = scoreOf(cat);
    return score === undefined ? sumStats(cat.baseStats) >= limits.exceptionalTotal : score >= limits.exceptionalScore;
  };

  const findFaults = (cat: Cat): string[] => {
    const score = scoreOf(cat);
    if (score !== undefined) return score <= limits.donationScore ? [`score ${score.toFixed(1)}`] : [];
    const total = sumStats(cat.baseStats);
    const topStat = Math.max(...cat.baseStats);
    return [
      ...(total <= limits.donationTotal ? [`stat total only ${total}`] : []),
      ...(topStat <= limits.donationTopStat ? [`no stat above ${topStat}`] : []),
    ];
  };

  return {
    isExceptional,
    describeExceptional: (cat) => {
      const score = scoreOf(cat);
      return score === undefined ? `stat total ${limits.exceptionalTotal} or more` : `score ${score.toFixed(1)}`;
    },
    donationReasons: (cat) => {
      // Cats that never age are worth keeping whatever their stats.
      if (isExceptional(cat) || isAgeless(cat)) return [];
      const faults = findFaults(cat);
      // Aggression alone is not a reason, but it adds to the case.
      const isAggressive = faults.length > 0 && (cat.aggression ?? 0) >= HIGH_AGGRESSION;
      return isAggressive ? [...faults, 'high aggression'] : faults;
    },
  };
}
