import type { Conditions } from '../../breeding/pair';
import { isGoodMatch } from '../../breeding/match';
import type { Family } from '../../family/family';
import { nightlyChance } from '../../genetics/attraction';
import { birthRisk } from '../../genetics/birthRisk';
import { chanceOfHigher } from '../../genetics/kittenStats';
import type { Cat } from '../../model/cat';
import { type Breeder, inbreedingOf, nightsBefore, nightsFor, type Step, toBreeder, toKitten } from './breeder';
import { countSevens, hasAll, SETS, type Sevens } from './sevens';

export interface RecipeSearch {
  family: Family;
  conditions: Conditions;
  /** Highest risk to allow at every step, from 0 to 1. */
  maxRisk: number;
}

/** The last step of a recipe, and the nights that the whole of it takes. */
export interface Recipe {
  step: Step;
  nights: number;
}

const MOST_GENERATIONS = 4;
/** How many ways of getting each set of stats to keep in mind. More finds little that is better and takes longer. */
const WAYS = 6;

/**
 * Looks for the fastest way to breed a kitten that is 7 in every stat that any of the cats is 7 in. Works up one
 * generation at a time, and only keeps the fastest ways to get to each set of stats.
 */
class Search {
  readonly #options: RecipeSearch;
  readonly #goal: Sevens;
  readonly #cats: readonly Breeder[];
  /** The fastest kittens that have each set of stats at 7. */
  readonly #ways: Breeder[][] = Array.from({ length: SETS }, () => []);
  /** A new way to a set of stats must take fewer nights than this. */
  readonly #limits = new Float64Array(SETS).fill(Infinity);
  /** The chance that a kitten gets the higher of two values in this many stats. */
  readonly #chances: readonly number[];
  #found: Recipe | null = null;
  #nextId: number;

  constructor(cats: readonly Cat[], options: RecipeSearch) {
    this.#options = options;
    this.#cats = cats.map(toBreeder).filter(({ sevens }) => sevens !== 0);
    this.#goal = this.#cats.reduce((all, { sevens }) => all | sevens, 0);
    this.#nextId = cats.length;
    const chance = chanceOfHigher(options.conditions.stimulation);
    this.#chances = Array.from({ length: countSevens(SETS - 1) + 1 }, (_, stats) => chance ** stats);
    for (let set = 0; set < SETS; set++) {
      // Nobody needs to breed what plenty of cats have already.
      if (this.#cats.filter(({ sevens }) => hasAll(sevens, set)).length >= WAYS) this.#limits[set] = 0;
    }
  }

  run(): Recipe | null {
    let kittens: readonly Breeder[] = [];
    let latest = this.#cats;
    for (let generation = 1; generation <= MOST_GENERATIONS && latest.length > 0; generation++) {
      const others = generation === 1 ? [] : [...this.#cats, ...kittens.filter((kitten) => !latest.includes(kitten))];
      latest.forEach((a, i) => {
        for (const b of others) this.#tryPair(a, b);
        for (let j = i + 1; j < latest.length; j++) this.#tryPair(a, latest[j] as Breeder);
      });
      const known = new Set(kittens);
      kittens = [...new Set(this.#ways.flat())];
      latest = kittens.filter((kitten) => !known.has(kitten));
    }
    return this.#found ?? this.#nextBest();
  }

  /** For when the goal is out of reach: the most stats at 7 that can be had, if any cat still has fewer. */
  #nextBest(): Recipe | null {
    const already = Math.max(0, ...this.#cats.map(({ sevens }) => countSevens(sevens)));
    const [best] = this.#ways
      .flat()
      .sort((x, y) => countSevens(y.sevens) - countSevens(x.sevens) || x.nights - y.nights);
    return best?.step && countSevens(best.sevens) > already ? { step: best.step, nights: best.nights } : null;
  }

  /** Whether getting this set of stats from a pair in this many nights would be of any use. */
  #isUseful(needs: Sevens, a: Breeder, b: Breeder, nights: number): boolean {
    if (nights >= (this.#found?.nights ?? Infinity)) return false;
    if (needs === this.#goal) return true;
    return !hasAll(a.sevens, needs) && !hasAll(b.sevens, needs) && nights < (this.#limits[needs] as number);
  }

  /** Every set of stats that a pair's kitten could usefully have, if it took no more nights than it has to. */
  #findNeeds(a: Breeder, b: Breeder, before: number): Sevens[] {
    const both = a.sevens & b.sevens;
    const either = a.sevens ^ b.sevens;
    const needs: Sevens[] = [];
    // Goes through every part of `either`, from all of it down to nothing.
    for (let part = either; ; part = (part - 1) & either) {
      const fewest = before + 1 / (this.#chances[countSevens(part)] as number);
      if (this.#isUseful(both | part, a, b, fewest)) needs.push(both | part);
      if (part === 0) return needs;
    }
  }

  #tryPair(a: Breeder, b: Breeder): void {
    const before = nightsBefore(a, b);
    const needs = this.#findNeeds(a, b, before);
    if (needs.length === 0 || !this.#canBreed(a, b)) return;
    const { family, conditions, maxRisk } = this.#options;
    const nightly = nightlyChance(a.cat, b.cat, conditions.comfort);
    if (nightly === 0) return;
    const risk = birthRisk(inbreedingOf(a, b, family)).any;
    if (risk > maxRisk) return;
    for (const set of needs) {
      const split = countSevens(set & (a.sevens ^ b.sevens));
      const step = { a, b, needs: set, chance: (this.#chances[split] as number) * (1 - risk), risk, nightly };
      const nights = before + nightsFor(step);
      if (this.#isUseful(set, a, b, nights)) this.#keep(step, nights);
    }
  }

  #canBreed(a: Breeder, b: Breeder): boolean {
    if (!a.step && !b.step) return isGoodMatch(a.cat, b.cat);
    // A kitten of the right sex would be interested, but this partner would not.
    return ![a, b].some(({ cat }) => cat.sexuality === 'gay');
  }

  #keep(step: Step, nights: number): void {
    if (step.needs === this.#goal) {
      this.#found = { step, nights };
      return;
    }
    const kitten = toKitten(step, this.#nextId++, nights);
    for (let set = step.needs; set > 0; set = (set - 1) & step.needs) {
      if (nights >= (this.#limits[set] as number)) continue;
      // One way for each pair, or a set would fill up with near copies.
      const others = (this.#ways[set] as Breeder[]).filter((other) => other.step?.a !== step.a || other.step.b !== step.b);
      const ways = [...others, kitten].sort((x, y) => x.nights - y.nights).slice(0, WAYS);
      this.#ways[set] = ways;
      if (ways.length === WAYS) this.#limits[set] = (ways[WAYS - 1] as Breeder).nights;
    }
  }
}

export function findRecipe(cats: readonly Cat[], options: RecipeSearch): Recipe | null {
  return new Search(cats, options).run();
}
