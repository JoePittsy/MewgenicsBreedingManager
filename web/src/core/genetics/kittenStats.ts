import type { Cat } from '../model/cat';

export const TOP_STAT = 7;

/** What a kitten can get for one stat, which is always one of its parents' values. */
export interface StatForecast {
  low: number;
  high: number;
  expected: number;
}

/** Chance of inheriting the higher of two values. Below 0, stimulation favours the lower one. */
export function chanceOfHigher(stimulation: number): number {
  const favoured = (100 + Math.abs(stimulation)) / (200 + Math.abs(stimulation));
  return stimulation >= 0 ? favoured : 1 - favoured;
}

export function forecastStats(a: Cat, b: Cat, stimulation: number): StatForecast[] {
  const chance = chanceOfHigher(stimulation);
  return a.baseStats.map((value, i) => {
    const other = b.baseStats[i] ?? value;
    const low = Math.min(value, other);
    const high = Math.max(value, other);
    return { low, high, expected: low + (high - low) * chance };
  });
}
