/** The seven stats, in the order the save stores them. */
export const STATS = ['STR', 'DEX', 'CON', 'INT', 'SPD', 'CHA', 'LCK'] as const;

export type Stat = (typeof STATS)[number];

/** One value per stat, in `STATS` order. */
export type StatValues = readonly number[];

export function sumStats(values: StatValues): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}
