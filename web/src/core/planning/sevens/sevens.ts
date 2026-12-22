import type { Cat } from '../../model/cat';
import { type Stat, STATS } from '../../model/stats';
import { TOP_STAT } from '../../genetics/kittenStats';

/** The stats that are at 7, as one bit for each. Comparing these is much faster than comparing lists. */
export type Sevens = number;

/** How many different sets of stats there are. */
export const SETS = 2 ** STATS.length;

export function sevensOf({ baseStats }: Cat): Sevens {
  return baseStats.reduce((set, value, i) => (value >= TOP_STAT ? set | (1 << i) : set), 0);
}

export function statsIn(set: Sevens): Stat[] {
  return STATS.filter((_, i) => set & (1 << i));
}

const COUNTS = Array.from({ length: SETS }, (_, set) => statsIn(set).length);

export function countSevens(set: Sevens): number {
  return COUNTS[set] as number;
}

export function hasAll(set: Sevens, needed: Sevens): boolean {
  return (needed & ~set) === 0;
}
