import type { Grader } from '../cats/grading';
import type { Cat } from '../model/cat';
import type { ClassInfo } from '../model/gameData';
import { sumStats } from '../model/stats';
import { type ClassFit, fitOf } from './classFit';

export const PARTY_SIZE = 4;

export interface PartyMember {
  cat: Cat;
  fit: ClassFit;
}

interface Party {
  score: number;
  members: readonly PartyMember[];
}

function isBetter(a: Party, b: Party): boolean {
  return a.members.length > b.members.length || (a.members.length === b.members.length && a.score > b.score);
}

/**
 * Orders cats so that ties go to the one with least to offer the breeding pool. That also means the
 * suggestion does not depend on how the table happens to be sorted.
 */
export function byBreedingValue(a: Cat, b: Cat): number {
  const names = [a.name.toLowerCase(), b.name.toLowerCase()] as const;
  const byName = names[0] < names[1] ? -1 : Number(names[0] > names[1]);
  return sumStats(a.baseStats) - sumStats(b.baseStats) || byName || a.key - b.key;
}

/**
 * Picks the cats, each with a different class, whose fits add up to the most.
 *
 * Goes through the cats once, keeping the best party for each set of classes used so far. The
 * answer is exact, and the time grows with the number of cats rather than of possible parties.
 */
export function suggestParty(cats: readonly Cat[], classes: readonly ClassInfo[]): readonly PartyMember[] {
  let parties = new Map<number, Party>([[0, { score: 0, members: [] }]]);
  for (const cat of [...cats].sort(byBreedingValue)) {
    const fits = classes.map((info) => fitOf(cat.totalStats, info));
    const next = new Map(parties);
    for (const [used, party] of parties) {
      if (party.members.length === PARTY_SIZE) continue;
      fits.forEach((fit, i) => {
        const classBit = 1 << i;
        if (used & classBit) return;
        const score = party.score + fit.score;
        const known = next.get(used | classBit);
        if (!known || score > known.score) next.set(used | classBit, { score, members: [...party.members, { cat, fit }] });
      });
    }
    parties = next;
  }
  return [...parties.values()].reduce((best, party) => (isBetter(party, best) ? party : best)).members;
}

/** Splits cats into those free to go and those worth keeping safe at home for breeding. */
export function splitKeepers(
  cats: readonly Cat[],
  isMustBreed: (cat: Cat) => boolean,
  grader: Grader,
): { free: Cat[]; keepers: Cat[] } {
  const isKeeper = (cat: Cat) => isMustBreed(cat) || grader.isExceptional(cat);
  return { free: cats.filter((cat) => !isKeeper(cat)), keepers: cats.filter(isKeeper) };
}
