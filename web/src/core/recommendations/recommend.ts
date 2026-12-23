import type { ClassFit } from '../adventure/classFit';
import { suggestParty } from '../adventure/party';
import { canAdventure, whyNoAdventure } from '../cats/eligibility';
import type { Grader } from '../cats/grading';
import type { Cat } from '../model/cat';
import type { ClassInfo } from '../model/gameData';
import { sumStats } from '../model/stats';
import { capitalised } from '../text';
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

function explainNoAction(cat: Cat, isBlocked: boolean): string {
  const note = whyNoAdventure(cat) ?? 'Spare adventurer';
  return isBlocked ? `${note}, marked don't breed` : note;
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
  const party = suggestParty(house.filter((cat) => !keepers.has(cat) && canAdventure(cat)), classes);
  const travellers = new Map(party.map(({ cat, fit }) => [cat, fit]));

  const result: Recommendations = { keep: [], adventure: [], donate: [], none: [] };
  for (const cat of house) {
    const kept = keepers.get(cat);
    const fit = travellers.get(cat);
    const reasons = grader.donationReasons(cat);
    if (kept) result.keep.push({ cat, why: capitalised(kept.join(', ')) });
    else if (fit) {
      const otherwise = reasons.length > 0 ? ', otherwise donate' : '';
      result.adventure.push({ cat, fit, why: `Best as ${fit.info.name}${otherwise}` });
    } else if (reasons.length > 0) result.donate.push({ cat, why: capitalised(reasons.join(', ')) });
    else result.none.push({ cat, why: explainNoAction(cat, marks.isBlocked(cat)) });
  }
  for (const action of ACTIONS) result[action].sort(byStatsThenName);
  return result;
}
