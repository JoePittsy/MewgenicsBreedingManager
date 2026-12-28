import type { Family } from '../family/family';
import { whyNoKittens } from '../genetics/attraction';
import { birthRisk } from '../genetics/birthRisk';
import type { Cat } from '../model/cat';
import type { Subject } from './scope';

const canHaveKittens = (a: Cat, b: Cat) => whyNoKittens(a, b) === null;

/**
 * The risk of a new disorder or birth defect in each cat's kittens, averaged over every cat in scope it could have
 * them with. From 0 to 1, and left out for a cat with no possible partner.
 */
export function averageRisks(
  subjects: readonly Subject[],
  family: Family,
  canPair: (a: Cat, b: Cat) => boolean = canHaveKittens,
): ReadonlyMap<number, number> {
  const sums = new Float64Array(subjects.length);
  const partners = new Uint32Array(subjects.length);
  const count = (i: number, risk: number) => {
    sums[i] = (sums[i] as number) + risk;
    partners[i] = (partners[i] as number) + 1;
  };
  subjects.forEach((a, i) => {
    for (let j = i + 1; j < subjects.length; j++) {
      const b = subjects[j] as Subject;
      if ((!a.isInScope && !b.isInScope) || !canPair(a.cat, b.cat)) continue;
      const risk = birthRisk(family.inbreedingOfKittens(a.cat, b.cat)).any;
      if (b.isInScope) count(i, risk);
      if (a.isInScope) count(j, risk);
    }
  });
  const averages = subjects.map(({ cat }, i) => [cat.key, (sums[i] as number) / (partners[i] as number)] as const);
  return new Map(averages.filter(([, average]) => !Number.isNaN(average)));
}
