import { chanceOfHigher } from '../genetics/kittenStats';
import type { Cat } from '../model/cat';
import { type Stat, STATS } from '../model/stats';
import type { Goal, Wishes } from './goals';
import { makeWishOdds, type WishOdds } from './wishOdds';

export interface GoalRating {
  /** What the pair's kittens are worth to the goal, on top of what they are worth to anyone. */
  points: number;
  /** The wished traits that a kitten may get. */
  odds: WishOdds;
}

interface Parents {
  a: Cat;
  b: Cat;
  /** Their kittens' own. */
  inbreeding: number;
}

/** Points for each point that the stats that matter are above the average of all of them. */
const POINTS_PER_STAT = 4;

function makeStatPoints(stats: readonly Stat[], stimulation: number): (parents: Parents) => number {
  if (stats.length === 0) return () => 0;
  const chance = chanceOfHigher(stimulation);
  const shares = STATS.map((stat) => (stats.includes(stat) ? 1 / stats.length : 0) - 1 / STATS.length);
  return ({ a, b }) => {
    let points = 0;
    for (let i = 0; i < shares.length; i++) {
      const [one, other] = [a.baseStats[i] as number, b.baseStats[i] as number];
      const expected = Math.max(one, other) * chance + Math.min(one, other) * (1 - chance);
      points += expected * (shares[i] as number) * POINTS_PER_STAT;
    }
    return points;
  };
}

/**
 * Prepares to turn odds into points. The pair with the best chance of a trait gets the full strength of the wish, or
 * traits that are rarely passed on, like abilities, would hardly count.
 */
function makeWishPoints(all: readonly WishOdds[], wishes: Wishes): (odds: WishOdds) => number {
  const best = new Map<string, number>();
  for (const odds of all) {
    for (const [key, chance] of odds) best.set(key, Math.max(best.get(key) ?? 0, chance));
  }
  return (odds) => {
    let points = 0;
    for (const [key, chance] of odds) points += ((wishes[key] ?? 0) * chance) / (best.get(key) as number);
    return points;
  };
}

/** Rates pairs by how well their kittens would suit a goal, compared with each other. */
export function rateForGoal(pairs: readonly Parents[], { wishes, stats }: Goal, stimulation: number): GoalRating[] {
  const statPoints = makeStatPoints(stats, stimulation);
  const oddsOf = makeWishOdds(wishes, stimulation);
  const all = pairs.map(({ a, b, inbreeding }) => oddsOf(a, b, inbreeding));
  const wishPoints = makeWishPoints(all, wishes);
  return pairs.map((pair, i) => {
    const odds = all[i] as WishOdds;
    return { odds, points: statPoints(pair) + wishPoints(odds) };
  });
}
