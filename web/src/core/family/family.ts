import { Kinship } from '../genetics/kinship';
import type { Cat } from '../model/cat';
import { buildFamilyTree } from './familyTree';

const FARTHEST = 8;
const RECENT = 3;

export interface SharedAncestors {
  /** Closest first. Includes either cat, if it is an ancestor of the other. */
  cats: Cat[];
  /** How many are within three generations of both cats. */
  recent: number;
}

/** Answers questions about how the cats of a save are related. */
export class Family {
  readonly #cats: ReadonlyMap<number, Cat>;
  readonly #positions: ReadonlyMap<number, number>;
  readonly #kinship: Kinship;
  /** Generations back to each ancestor, by the cat they belong to. */
  readonly #ancestors = new Map<number, Map<number, number>>();

  constructor(cats: readonly Cat[]) {
    const keys = cats.map((cat) => cat.key);
    this.#cats = new Map(cats.map((cat) => [cat.key, cat]));
    this.#positions = new Map(keys.map((key, position) => [key, position]));
    this.#kinship = new Kinship(buildFamilyTree(keys, new Map(cats.map((cat) => [cat.key, cat.parents]))));
  }

  /** How inbred kittens of these two would be, from 0 to 1. */
  inbreedingOfKittens(a: Cat, b: Cat): number {
    return this.#kinship.between(this.#positions.get(a.key) as number, this.#positions.get(b.key) as number);
  }

  sharedAncestors(a: Cat, b: Cat): SharedAncestors {
    const [ofA, ofB] = [this.#ancestorsOf(a), this.#ancestorsOf(b)];
    const distances = [...ofA].flatMap(([key, distance]) => {
      const other = ofB.get(key);
      return other === undefined ? [] : [{ key, farthest: Math.max(distance, other) }];
    });
    distances.sort((x, y) => x.farthest - y.farthest);
    return {
      cats: distances.map(({ key }) => this.#cats.get(key) as Cat),
      recent: distances.filter(({ farthest }) => farthest <= RECENT).length,
    };
  }

  /** The cat itself and its ancestors, with how many generations back each one first appears. */
  #ancestorsOf(cat: Cat): Map<number, number> {
    const known = this.#ancestors.get(cat.key);
    if (known) return known;
    const distances = new Map([[cat.key, 0]]);
    // Visiting a map also visits what is added on the way, so this works outwards one generation at a time.
    for (const [key, distance] of distances) {
      if (distance === FARTHEST) break;
      for (const parent of this.#cats.get(key)?.parents ?? []) {
        if (parent !== null && !distances.has(parent)) distances.set(parent, distance + 1);
      }
    }
    this.#ancestors.set(cat.key, distances);
    return distances;
  }
}

/** Kept for as long as the list of cats is, so every screen can ask for it freely. */
const families = new WeakMap<readonly Cat[], Family>();

export function familyOf(cats: readonly Cat[]): Family {
  let family = families.get(cats);
  if (!family) families.set(cats, (family = new Family(cats)));
  return family;
}
