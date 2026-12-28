import { fatherFirst } from '../genetics/attraction';
import type { Cat } from '../model/cat';
import type { BreedingMarks } from '../recommendations/keepers';
import { isGoodMatch } from './match';
import { assessPair, type Circumstances, type Pair } from './pair';

export const PAIR_ORDERS = ['best', 'safest'] as const;
export type PairOrder = (typeof PAIR_ORDERS)[number];

interface Search extends Circumstances {
  /** Every cat that could be in a pair. */
  cats: readonly Cat[];
  /** Only find partners for this cat. */
  focus: Cat | null;
  marks: BreedingMarks;
}

/** Finds the pairs worth having, in no particular order. */
export function findPairs({ cats, focus, marks, ...circumstances }: Search): Pair[] {
  const isAvailable = (cat: Cat) => cat.status !== 'gone' && !marks.isBlocked(cat);
  const candidates = cats.filter((cat) => cat !== focus && isAvailable(cat));
  const pairs: Pair[] = [];
  const firsts = focus ? [focus] : candidates;
  firsts.forEach((a, i) => {
    for (const b of focus ? candidates : candidates.slice(i + 1)) {
      if (!isGoodMatch(a, b)) continue;
      const [first, second] = focus ? [a, b] : fatherFirst(a, b);
      pairs.push(assessPair(first, second, circumstances));
    }
  });
  return pairs;
}

/** Sorts by score, after any pairs with a cat that must breed, or by risk alone. */
export function sortPairs<T extends Pair>(pairs: readonly T[], order: PairOrder, marks: BreedingMarks): T[] {
  const byScore = (x: Pair, y: Pair) => y.score - x.score;
  const byRisk = (x: Pair, y: Pair) => x.risk - y.risk || x.inbreeding - y.inbreeding || byScore(x, y);
  if (order === 'safest') return [...pairs].sort(byRisk);
  const isWanted = ({ a, b }: Pair) => marks.isMustBreed(a) || marks.isMustBreed(b);
  const [wanted, others] = [pairs.filter(isWanted), pairs.filter((pair) => !isWanted(pair))];
  return [...wanted.sort(byScore), ...others.sort(byScore)];
}
