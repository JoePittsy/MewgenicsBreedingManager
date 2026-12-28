import { findPairs, sortPairs } from '../breeding/findPairs';
import { eagerness, type Pair } from '../breeding/pair';
import type { Family } from '../family/family';
import type { Cat } from '../model/cat';
import type { BreedingMarks } from '../recommendations/keepers';
import { type GoalRating, rateForGoal } from './goalPoints';
import type { Goal } from './goals';
import type { WishOdds } from './wishOdds';

export interface GoalPair extends Pair {
  /** The wished traits that a kitten may get. */
  odds: WishOdds;
}

interface GoalSearch {
  cats: readonly Cat[];
  family: Family;
  stimulation: number;
  marks: BreedingMarks;
  goal: Goal;
  /** Highest risk to allow, from 0 to 1. */
  maxRisk: number;
}

/** Finds the pairs whose kittens suit a goal, best first. If any trait is wanted, each pair can pass on at least one. */
export function findGoalPairs({ goal, maxRisk, ...search }: GoalSearch): GoalPair[] {
  const { stimulation, marks } = search;
  const wanted = Object.keys(goal.wishes).filter((key) => (goal.wishes[key] as number) > 0);
  const allowed = findPairs({ ...search, focus: null }).filter(({ risk }) => risk <= maxRisk);
  const ratings = rateForGoal(allowed, goal, stimulation);
  const pairs = allowed.flatMap((pair, i) => {
    const { odds, points } = ratings[i] as GoalRating;
    if (wanted.length > 0 && !wanted.some((key) => odds.has(key))) return [];
    return [{ ...pair, odds, score: pair.score + points * eagerness(pair.a, pair.b) }];
  });
  return sortPairs(pairs, 'best', marks);
}
