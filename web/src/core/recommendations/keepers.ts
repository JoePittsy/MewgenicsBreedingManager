import { byBreedingValue } from '../adventure/party';
import type { Grader } from '../cats/grading';
import type { Cat, Gender } from '../model/cat';
import { STATS, sumStats } from '../model/stats';

const TOP_STAT = 7;
/** A 7 is rare when no more than this many cats in the house have it. */
const RARE_COUNT = 2;
const SHARE_TO_KEEP = 1 / 3;
const FEWEST_TO_KEEP = 4;
const FEWEST_OF_EACH_SEX = 2;

/** Marks that change what is recommended for a cat. */
export interface BreedingMarks {
  isMustBreed(cat: Cat): boolean;
  isBlocked(cat: Cat): boolean;
  /** Whether the way to a perfect cat needs this one. */
  isInPlan?(cat: Cat): boolean;
}

function findRareSevens(house: readonly Cat[]): { stat: number; holders: number }[] {
  return STATS.map((_, stat) => ({
    stat,
    holders: house.filter((cat) => (cat.baseStats[stat] as number) >= TOP_STAT).length,
  })).filter(({ holders }) => holders > 0 && holders <= RARE_COUNT);
}

function describeSeven(stat: number, holders: number): string {
  const name = STATS[stat];
  return holders === 1 ? `only cat with a 7 in ${name}` : `one of ${holders} cats with a 7 in ${name}`;
}

function standOutReasons(
  cat: Cat,
  rareSevens: { stat: number; holders: number }[],
  marks: BreedingMarks,
  grader: Grader,
): string[] {
  const reasons = marks.isMustBreed(cat) ? ['must breed'] : [];
  if (marks.isBlocked(cat)) return reasons;
  if (marks.isInPlan?.(cat)) reasons.push('in your perfect cat plan');
  if (grader.isExceptional(cat)) reasons.push(grader.describeExceptional(cat));
  for (const { stat, holders } of rareSevens) {
    if ((cat.baseStats[stat] as number) >= TOP_STAT) reasons.push(describeSeven(stat, holders));
  }
  return reasons;
}

/** Highest base stats first, then by name. */
function byBestFirst(a: Cat, b: Cat): number {
  return sumStats(b.baseStats) - sumStats(a.baseStats) || byBreedingValue(a, b);
}

/**
 * Chooses the cats to keep, with the reasons. Those that stand out come first. The best of the rest
 * then join them, so that the house never runs out of breeding cats of either sex.
 */
export function chooseKeepers(house: readonly Cat[], marks: BreedingMarks, grader: Grader): Map<Cat, string[]> {
  const keepers = new Map<Cat, string[]>();
  const rareSevens = findRareSevens(house);
  for (const cat of house) {
    const reasons = standOutReasons(cat, rareSevens, marks, grader);
    if (reasons.length > 0) keepers.set(cat, reasons);
  }

  const spare = house.filter((cat) => !keepers.has(cat) && !marks.isBlocked(cat)).sort(byBestFirst);
  const breeders = [...keepers.keys()].filter((cat) => !marks.isBlocked(cat));
  const keepBest = (candidates: Cat[], wanted: number, reason: string) => {
    for (const cat of candidates.slice(0, Math.max(wanted, 0))) {
      keepers.set(cat, [reason]);
      breeders.push(cat);
    }
  };
  for (const sex of ['male', 'female'] satisfies Gender[]) {
    const kept = breeders.filter((cat) => cat.gender === sex).length;
    const candidates = spare.filter((cat) => cat.gender === sex);
    keepBest(candidates, FEWEST_OF_EACH_SEX - kept, `among your best ${sex}s`);
  }
  const target = Math.max(FEWEST_TO_KEEP, Math.ceil(house.length * SHARE_TO_KEEP));
  const remaining = spare.filter((cat) => !keepers.has(cat));
  keepBest(remaining, target - breeders.length, 'among your best');
  return keepers;
}
