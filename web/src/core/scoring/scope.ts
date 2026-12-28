import { ageOf } from '../cats/age';
import type { Cat } from '../model/cat';
import { STATS, sumStats, type StatValues } from '../model/stats';
import { ratedTraitsOf } from './catTraits';
import { type StatBasis, statsFor } from './statBasis';

export const TOP_STAT = 7;

/** A cat that is being scored. */
export interface Subject {
  cat: Cat;
  stats: StatValues;
  total: number;
  /** One bit for each stat of 7 or more, which makes sets of them quick to compare. */
  sevens: number;
  age: number | null;
  isInScope: boolean;
}

/** The cats being scored, and what they are measured against. */
export interface Scope {
  subjects: readonly Subject[];
  subjectsByKey: ReadonlyMap<number, Subject>;
  /** How many cats in scope have a 7 in each stat. */
  sevenHolders: readonly number[];
  /** How many cats in scope have each trait. */
  traitHolders: ReadonlyMap<string, number>;
  /** Every different stat total in scope, lowest first. */
  totals: readonly number[];
  /** Who each cat is hated by. */
  hatedBy: ReadonlyMap<number, readonly Subject[]>;
}

interface ScopeOptions {
  cats: readonly Cat[];
  isInScope(cat: Cat): boolean;
  basis: StatBasis;
  today: number;
}

function toSubject(cat: Cat, { isInScope, basis, today }: ScopeOptions): Subject {
  const stats = statsFor(cat, basis);
  return {
    cat,
    stats,
    total: sumStats(stats),
    sevens: stats.reduce((bits, value, i) => (value >= TOP_STAT ? bits | (1 << i) : bits), 0),
    age: ageOf(cat, today),
    isInScope: isInScope(cat),
  };
}

function countHolders(cats: readonly Cat[]): Map<string, number> {
  const holders = new Map<string, number>();
  for (const { key } of cats.flatMap(ratedTraitsOf)) holders.set(key, (holders.get(key) ?? 0) + 1);
  return holders;
}

export function buildScope(options: ScopeOptions): Scope {
  const subjects = options.cats.map((cat) => toSubject(cat, options));
  const inScope = subjects.filter((subject) => subject.isInScope);
  const hatedBy = new Map<number, Subject[]>();
  for (const subject of subjects) {
    const { haterKey } = subject.cat;
    if (haterKey !== null) hatedBy.set(haterKey, [...(hatedBy.get(haterKey) ?? []), subject]);
  }
  return {
    subjects,
    subjectsByKey: new Map(subjects.map((subject) => [subject.cat.key, subject])),
    sevenHolders: STATS.map((_, i) => inScope.filter(({ sevens }) => sevens & (1 << i)).length),
    traitHolders: countHolders(inScope.map(({ cat }) => cat)),
    totals: [...new Set(inScope.map(({ total }) => total))].sort((a, b) => a - b),
    hatedBy,
  };
}
