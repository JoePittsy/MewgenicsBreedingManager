import { isAgeless } from './age';
import type { Cat } from '../model/cat';
import { sumStats } from '../model/stats';

const EXCEPTIONAL_TOTAL = 40;
const DONATION_TOTAL = 34;
const DONATION_TOP_STAT = 6;

/** Worth keeping for breeding. */
export function isExceptional(cat: Cat): boolean {
  return sumStats(cat.baseStats) >= EXCEPTIONAL_TOTAL;
}

/** Has little to offer kittens. Cats that never age are worth keeping whatever their stats. */
export function isDonationCandidate(cat: Cat): boolean {
  if (isExceptional(cat) || isAgeless(cat)) return false;
  return sumStats(cat.baseStats) <= DONATION_TOTAL || Math.max(...cat.baseStats) <= DONATION_TOP_STAT;
}
