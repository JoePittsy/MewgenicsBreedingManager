import type { ByteReader } from '../binary/byteReader';
import type { Mutation } from '../model/cat';
import { STATS, type StatValues } from '../model/stats';

export interface CatStats {
  base: StatValues;
  total: StatValues;
  /** True when levelling, or a fight, has raised any stat. */
  hasGains: boolean;
}

function readSeven(reader: ByteReader): number[] {
  return STATS.map(() => reader.i32());
}

/** Reads stats at birth, then the two sets of changes made since, and adds mutation bonuses. */
export function readStats(reader: ByteReader, mutations: readonly Mutation[]): CatStats {
  const base = readSeven(reader);
  const gains = readSeven(reader);
  const other = readSeven(reader);
  const total = base.map((value, i) => {
    let sum = value + (gains[i] as number) + (other[i] as number);
    for (const { stats } of mutations) sum += stats?.[i] ?? 0;
    return sum;
  });
  return { base, total, hasGains: gains.some((gain) => gain > 0) };
}
