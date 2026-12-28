import { type FamilyTree, NO_PARENT } from '../family/familyTree';

/**
 * Calculates how closely related cats are. The kinship of two cats is the inbreeding their
 * kittens would have. Results are remembered, so asking about many pairs stays fast.
 */
export class Kinship {
  readonly #tree: FamilyTree;
  readonly #known = new Map<number, number>();

  constructor(tree: FamilyTree) {
    this.#tree = tree;
  }

  /** Kinship of two cats, given as positions in the family tree. */
  between(a: number, b: number): number {
    if (a === NO_PARENT || b === NO_PARENT) return 0;
    const { parentA, parentB, generation } = this.#tree;
    if (a === b) return (1 + this.inbreedingOf(a)) / 2;

    // Step back from the younger cat, since the older one cannot be its descendant.
    const isYounger = (generation[a] as number) > (generation[b] as number);
    const young = isYounger ? a : b;
    const old = isYounger ? b : a;
    if (generation[young] === 0) return 0;

    const pair = Math.min(a, b) * parentA.length + Math.max(a, b);
    const known = this.#known.get(pair);
    if (known !== undefined) return known;
    const kinship = (this.between(parentA[young] as number, old) + this.between(parentB[young] as number, old)) / 2;
    this.#known.set(pair, kinship);
    return kinship;
  }

  /** A cat's own inbreeding, which is the kinship of its parents. */
  inbreedingOf(cat: number): number {
    const { parentA, parentB } = this.#tree;
    return this.between(parentA[cat] as number, parentB[cat] as number);
  }
}
