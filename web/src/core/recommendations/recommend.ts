import type { ClassFit } from '../adventure/classFit';
import { suggestParty } from '../adventure/party';
import type { Grader } from '../cats/grading';
import type { Cat } from '../model/cat';
import type { ClassInfo } from '../model/gameData';
import { sumStats } from '../model/stats';
import { type BreedingMarks, chooseKeepers } from './keepers';

export const ACTIONS = ['keep', 'adventure', 'donate', 'none'] as const;
export type Action = (typeof ACTIONS)[number];

export interface Recommendation {
  cat: Cat;
  why: string;
  /** Suggested class, for cats to send on an adventure. */
  fit?: ClassFit;
}

export type Recommendations = Record<Action, Recommendation[]>;

function canGo(cat: Cat): boolean {
  return cat.isAccessible && !cat.hasAdventured;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function explainNoAction(cat: Cat, isBlocked: boolean): string {
  const adventured = cat.hasAdventured ? 'Has been on an adventure' : 'Not able to go on an adventure yet';
  const note = canGo(cat) ? 'Spare for a later adventure' : adventured;
  return isBlocked ? `${note}; excluded from breeding` : note;
}

/** Highest base stats first, then by name. */
function byStatsThenName(a: Recommendation, b: Recommendation): number {
  const names = [a.cat.name.toLowerCase(), b.cat.name.toLowerCase()] as const;
  return sumStats(b.cat.baseStats) - sumStats(a.cat.baseStats) || (names[0] < names[1] ? -1 : Number(names[0] > names[1]));
}

/** Gives every cat in the house one action: keep for breeding, adventure, donate, or none. */
export function recommendActions(
  cats: readonly Cat[],
  classes: readonly ClassInfo[],
  marks: BreedingMarks,
  grader: Grader,
): Recommendations {
  const house = cats.filter((cat) => cat.status === 'house');
  const keepers = chooseKeepers(house, marks, grader);
  const party = suggestParty(house.filter((cat) => !keepers.has(cat) && canGo(cat)), classes);
  const travellers = new Map(party.map(({ cat, fit }) => [cat, fit]));

  const result: Recommendations = { keep: [], adventure: [], donate: [], none: [] };
  for (const cat of house) {
    const kept = keepers.get(cat);
    const fit = travellers.get(cat);
    const reasons = grader.donationReasons(cat);
    if (kept) result.keep.push({ cat, why: kept.join('; ') });
    else if (fit) {
      const extra = reasons.length > 0 ? '; would otherwise be a donation candidate' : '';
      result.adventure.push({ cat, fit, why: `Best fit as ${fit.info.name} (fit ${fit.score})${extra}` });
    } else if (reasons.length > 0) result.donate.push({ cat, why: capitalise(reasons.join('; ')) });
    else result.none.push({ cat, why: explainNoAction(cat, marks.isBlocked(cat)) });
  }
  for (const action of ACTIONS) result[action].sort(byStatsThenName);
  return result;
}
