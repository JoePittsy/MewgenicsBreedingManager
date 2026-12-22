import { classBonuses } from '../gameData/classes';
import type { Cat } from '../model/cat';
import type { StatValues } from '../model/stats';

/** Which of a cat's stats count: at birth, at birth with its mutations, or as they are now. */
export const STAT_BASES = ['birth', 'mutated', 'now'] as const;
export type StatBasis = (typeof STAT_BASES)[number];

function add(stats: StatValues, bonuses: StatValues | null): StatValues {
  return bonuses ? stats.map((value, i) => value + (bonuses[i] ?? 0)) : stats;
}

/** Stats at birth, plus what the cat's mutations and birth defects do to them. */
export function mutatedStats({ baseStats, mutations, defects }: Cat): StatValues {
  return [...mutations, ...defects].reduce((stats, mutation) => add(stats, mutation.stats), baseStats);
}

export function statsFor(cat: Cat, basis: StatBasis): StatValues {
  if (basis === 'birth') return cat.baseStats;
  return basis === 'mutated' ? mutatedStats(cat) : add(cat.totalStats, classBonuses(cat.className));
}

/** True when an injury holds a stat below what the cat was born with. */
export function isInjured(cat: Cat): boolean {
  return mutatedStats(cat).some((healthy, i) => (cat.totalStats[i] ?? 0) < healthy);
}
