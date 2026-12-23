import type { Family } from '../../family/family';
import type { Cat } from '../../model/cat';
import { STATS } from '../../model/stats';
import { sevensOf, type Sevens } from './sevens';

/** A cat, or a kitten that is still to be bred. */
export interface Breeder {
  /** Kittens come after their parents. */
  id: number;
  /** For a kitten, a stand-in with what can be expected of it. */
  cat: Cat;
  sevens: Sevens;
  /** Nights it takes to get this breeder. */
  nights: number;
  /** How to breed it, or null for a cat that is already there. */
  step: Step | null;
}

/** Two breeders that have kittens until one has the needed stats at 7. */
export interface Step {
  a: Breeder;
  b: Breeder;
  needs: Sevens;
  /** Chance that a kitten is right, sex aside. */
  chance: number;
  risk: number;
  /** Chance of kittens each night. */
  nightly: number;
}

/** Kittens grow up on their second day. */
const DAYS_TO_GROW = 2;

export function toBreeder(cat: Cat, id: number): Breeder {
  return { id, cat, sevens: sevensOf(cat), nights: 0, step: null };
}

/** Nights until a pair has the right kitten, on average. */
export function nightsFor({ chance, nightly }: Pick<Step, 'chance' | 'nightly'>): number {
  return 1 / (chance * nightly);
}

/**
 * The kitten that has to be of a certain sex for the two to breed, if any. If both are still to be bred, that is the
 * one that comes along faster.
 */
export function pickyKitten(a: Breeder, b: Breeder): Breeder | null {
  if (!a.step && !b.step) return null;
  if (a.step && b.step) return nightsFor(a.step) < nightsFor(b.step) ? a : b;
  const [kitten, partner] = a.step ? [a, b] : [b, a];
  return partner.cat.gender === 'unknown' ? null : kitten;
}

/** Nights that a step takes, with everything that has to happen before it. */
export function nightsBefore(a: Breeder, b: Breeder): number {
  const picky = pickyKitten(a, b)?.step;
  // Half of the kittens are of the other sex, so it takes twice as many.
  return a.nights + b.nights + (picky ? nightsFor(picky) : 0) + DAYS_TO_GROW;
}

/** A stand-in for a kitten. Its sex is left open, and so is everything that is not inherited. */
export function toKitten(step: Step, id: number, nights: number): Breeder {
  const [a, b] = [step.a.cat, step.b.cat];
  const stats = STATS.map((_, i) => (step.needs & (1 << i) ? 7 : ((a.baseStats[i] ?? 0) + (b.baseStats[i] ?? 0)) / 2));
  const cat: Cat = {
    ...a,
    key: -id,
    gender: 'unknown',
    sexuality: 'straight',
    sameSexAttraction: 0,
    baseStats: stats,
    totalStats: stats,
    libido: null,
    aggression: null,
    loverKey: null,
    haterKey: null,
    parents: [a.key, b.key],
    birthDay: null,
    passives: [],
    disorders: [],
  };
  return { id, cat, sevens: step.needs, nights, step };
}

/** How inbred kittens of two breeders would be. Works for kittens that don't exist yet. */
export function inbreedingOf(a: Breeder, b: Breeder, family: Family): number {
  if (a === b) return a.step ? (1 + inbreedingOf(a.step.a, a.step.b, family)) / 2 : 0.5;
  const [older, younger] = a.id < b.id ? [a, b] : [b, a];
  if (!younger.step) return family.inbreedingOfKittens(older.cat, younger.cat);
  return (inbreedingOf(younger.step.a, older, family) + inbreedingOf(younger.step.b, older, family)) / 2;
}
