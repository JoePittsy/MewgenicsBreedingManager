import type { Conditions } from '../../breeding/pair';
import { familyOf } from '../../family/family';
import type { Cat, Gender } from '../../model/cat';
import type { Save } from '../../model/save';
import { type Stat, STATS } from '../../model/stats';
import { type Breeder, pickyKitten, type Step } from './breeder';
import { findRecipe, type Recipe } from './searchRecipes';
import { countSevens, SETS, sevensOf, statsIn } from './sevens';

/** A cat by key, or the kitten of an earlier step by the step's position. */
export type PlannedParent = { cat: number } | { step: number };

export interface PlannedStep {
  parents: readonly [PlannedParent, PlannedParent];
  /** Stats that the kitten must be 7 in. */
  needs: readonly Stat[];
  /** The sex the kitten must have, `other` for the opposite of its partner's, or null if it makes no difference. */
  sex: Exclude<Gender, 'unknown'> | 'other' | null;
  /** Chance that a kitten is right, from 0 to 1. */
  chance: number;
  risk: number;
  /** Chance of kittens each night. A guess if a parent is still to be born. */
  nightly: number;
}

/** A way to get to a kitten with the most stats at 7, step by step. */
export interface BreedingLine {
  steps: readonly PlannedStep[];
  /** Stats at 7 in the end. */
  reaches: readonly Stat[];
  /** Nights it takes on average, doing one step after another. */
  nights: number;
}

export interface SevensPlan {
  /** Keys of the cats that are 7 in every stat. */
  perfect: readonly number[];
  /** Stats that no cat is 7 in, so that no kitten can be either. */
  missing: readonly Stat[];
  /** Fastest first. They share no cats, so that their kittens can breed with each other later on. */
  lines: readonly BreedingLine[];
}

export interface SevensWishes {
  conditions: Conditions;
  /** Highest risk to allow at every step, from 0 to 1. */
  maxRisk: number;
  /** Keys of the cats that must not breed. */
  blocked: ReadonlySet<number>;
}

const MOST_LINES = 4;

function sexFor(kitten: Breeder, partner: Breeder, picky: Breeder | null): PlannedStep['sex'] {
  if (kitten !== picky) return null;
  if (partner.step) return 'other';
  return partner.cat.gender === 'male' ? 'female' : 'male';
}

/** Lists a recipe's steps in the order to do them. Returns the position of the last one. */
function listSteps({ a, b, needs, chance, risk, nightly }: Step, sex: PlannedStep['sex'], steps: PlannedStep[]): number {
  const picky = pickyKitten(a, b);
  const toParent = (breeder: Breeder, partner: Breeder): PlannedParent => {
    if (!breeder.step) return { cat: breeder.cat.key };
    return { step: listSteps(breeder.step, sexFor(breeder, partner, picky), steps) };
  };
  const parents = [toParent(a, b), toParent(b, a)] as const;
  return steps.push({ parents, needs: statsIn(needs), sex, chance: sex ? chance / 2 : chance, risk, nightly }) - 1;
}

function toLine({ step, nights }: Recipe): BreedingLine {
  const steps: PlannedStep[] = [];
  listSteps(step, null, steps);
  return { steps, reaches: statsIn(step.needs), nights };
}

/** Keys of the parents that are already born. */
export function parentsIn({ parents }: PlannedStep): number[] {
  return parents.flatMap((parent) => ('cat' in parent ? [parent.cat] : []));
}

/** Keys of all the cats that a line needs. */
export function catsIn({ steps }: BreedingLine): Set<number> {
  return new Set(steps.flatMap(parentsIn));
}

/** Finds the fastest ways to breed cats that are 7 in every stat. */
export function planSevens(save: Save, { conditions, maxRisk, blocked }: SevensWishes): SevensPlan {
  const living = save.cats.filter((cat) => cat.status !== 'gone');
  const search = { family: familyOf(save.cats), conditions, maxRisk };
  const lines: BreedingLine[] = [];
  let pool: readonly Cat[] = living.filter((cat) => !blocked.has(cat.key));
  while (lines.length < MOST_LINES) {
    const recipe = findRecipe(pool, search);
    if (!recipe || countSevens(recipe.step.needs) < (lines[0]?.reaches.length ?? 0)) break;
    const line = toLine(recipe);
    lines.push(line);
    const used = catsIn(line);
    pool = pool.filter((cat) => !used.has(cat.key));
  }
  const found = living.reduce((all, cat) => all | sevensOf(cat), 0);
  return {
    perfect: living.filter((cat) => sevensOf(cat) === SETS - 1).map((cat) => cat.key),
    missing: STATS.filter((stat) => !statsIn(found).includes(stat)),
    lines,
  };
}
