import { assessPair, type Pair, rateKittens } from '../../breeding/pair';
import { isGoodMatch } from '../../breeding/match';
import { type Family } from '../../family/family';
import { whyNoKittens } from '../../genetics/attraction';
import type { Cat } from '../../model/cat';
import { sumStats } from '../../model/stats';
import { rateForGoal } from '../goalPoints';
import type { Goal } from '../goals';
import type { Aim, PlanWishes } from './setup';

/** A pair that can have kittens, whether or not anyone wants them. */
export interface PossiblePair extends Pick<Pair, 'a' | 'b' | 'inbreeding' | 'risk'> {
  /** Positions in the list of cats. */
  first: number;
  second: number;
  /** Whether the pair fits what the player asked for. */
  isFitting: boolean;
  /** Whether it does, or is the one to breed next. */
  isWanted: boolean;
}

/** Added to every kitten's worth, so that even an ordinary one is welcome if the player wants many. */
const WELCOME: Record<Aim, number> = { best: 0.25, balanced: 1, most: 4 };
const LEAST_WORTH = -1;
const MUST_BREED = 2;
/** For the two cats that the player should breed next. Outweighs what others in the room could have instead. */
const NEXT_PAIR = 14;
const UNWANTED = -2;

type Couple = Pick<PossiblePair, 'a' | 'b'>;

function isNext({ a, b }: Couple, { pair }: PlanWishes): boolean {
  return pair.includes(a.key) && pair.includes(b.key);
}

export function findPossiblePairs(cats: readonly Cat[], family: Family, wishes: PlanWishes): PossiblePair[] {
  const { setup, blocked } = wishes;
  const isUsed = cats.map((cat) => !blocked.has(cat.key) && sumStats(cat.baseStats) >= setup.minStats);
  const pairs: PossiblePair[] = [];
  cats.forEach((a, first) => {
    for (let second = first + 1; second < cats.length; second++) {
      const b = cats[second] as Cat;
      if (whyNoKittens(a, b) !== null) continue;
      const { inbreeding, risk } = assessPair(a, b, { family, stimulation: 0 });
      const isFitting = (isUsed[first] && isUsed[second] && risk <= setup.maxRisk && isGoodMatch(a, b)) as boolean;
      pairs.push({ a, b, inbreeding, risk, first, second, isFitting, isWanted: isFitting || isNext({ a, b }, wishes) });
    }
  });
  return pairs;
}

function at(sorted: readonly number[], share: number): number {
  return sorted[Math.floor((sorted.length - 1) * share)] ?? 0;
}

/** Scales scores so that a middling pair gets 0 and a very good one gets 1. */
function toScale(scores: readonly number[]): (score: number) => number {
  const sorted = [...scores].sort((x, y) => x - y);
  const middle = at(sorted, 0.5);
  const spread = at(sorted, 0.95) - middle;
  return (score) => (spread > 0 ? (score - middle) / spread : 0);
}

/**
 * What one night's kitten of each pair is worth in a room, in the order of `pairs`. A middling kitten is worth about 1,
 * and an unwanted one takes some away. Kittens of spare rooms count for nothing unless they are unwanted.
 */
export function worthOfKittens(
  pairs: readonly PossiblePair[],
  goal: Goal | null,
  stimulation: number,
  wishes: PlanWishes,
): Float64Array {
  const { setup, mustBreed } = wishes;
  if (!goal) return Float64Array.from(pairs, ({ isWanted }) => (isWanted ? 0 : UNWANTED / 2));
  const wanted = pairs.filter(({ isWanted }) => isWanted);
  const ratings = rateForGoal(wanted, goal, stimulation);
  const scores = wanted.map(({ a, b, risk }, i) => rateKittens(a, b, stimulation, risk) + (ratings[i]?.points ?? 0));
  const scale = toScale(scores);
  let next = 0;
  const favourOf = (couple: Couple) => {
    if (isNext(couple, wishes)) return NEXT_PAIR;
    return mustBreed.has(couple.a.key) || mustBreed.has(couple.b.key) ? MUST_BREED : 0;
  };
  return Float64Array.from(pairs, (pair) => {
    if (!pair.isWanted) return UNWANTED;
    return Math.max(WELCOME[setup.aim] + scale(scores[next++] as number), LEAST_WORTH) + favourOf(pair);
  });
}
