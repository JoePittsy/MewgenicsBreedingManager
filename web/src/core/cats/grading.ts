import type { Cat } from '../model/cat';
import { sumStats } from '../model/stats';
import { isAgeless } from './age';

const EXCEPTIONAL_TOTAL = 40;
const DONATION_TOTAL = 34;
const DONATION_TOP_STAT = 6;
const HIGH_AGGRESSION = 0.66;

/** Worth keeping for breeding. */
export function isExceptional(cat: Cat): boolean {
  return sumStats(cat.baseStats) >= EXCEPTIONAL_TOTAL;
}

/** Why a cat has little to offer kittens. Empty when it is worth keeping. */
export function donationReasons(cat: Cat): string[] {
  // Cats that never age are worth keeping whatever their stats.
  if (isExceptional(cat) || isAgeless(cat)) return [];
  const reasons: string[] = [];
  const total = sumStats(cat.baseStats);
  const topStat = Math.max(...cat.baseStats);
  if (total <= DONATION_TOTAL) reasons.push(`base stat total is only ${total}`);
  if (topStat <= DONATION_TOP_STAT) reasons.push(`best base stat is only ${topStat}`);
  // Aggression alone is not a reason, but it adds to the case.
  if (reasons.length > 0 && (cat.aggression ?? 0) >= HIGH_AGGRESSION) reasons.push('high aggression');
  return reasons;
}

export function isDonationCandidate(cat: Cat): boolean {
  return donationReasons(cat).length > 0;
}
