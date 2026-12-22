/** The two parents of a cat, by key, as far as the save knows them. */
export type ParentKeys = readonly [number | null, number | null];

/**
 * Family links between cats, stored as positions in the cat list.
 * Flat arrays keep the inbreeding calculations fast on large family trees.
 */
export interface FamilyTree {
  parentA: Int32Array;
  parentB: Int32Array;
  generation: Int32Array;
}

export const NO_PARENT = -1;

const UNVISITED = -1;
const IN_PROGRESS = -2;

/** Links each cat to its parents, ignoring parents that are no longer in the save. */
function linkParents(keys: readonly number[], parents: ReadonlyMap<number, ParentKeys>): FamilyTree {
  const positions = new Map(keys.map((key, position) => [key, position]));
  const find = (child: number, parent: number | null | undefined) =>
    parent === child ? NO_PARENT : (positions.get(parent ?? NO_PARENT) ?? NO_PARENT);
  return {
    parentA: Int32Array.from(keys, (key) => find(key, parents.get(key)?.[0])),
    parentB: Int32Array.from(keys, (key) => find(key, parents.get(key)?.[1])),
    generation: new Int32Array(keys.length).fill(UNVISITED),
  };
}

/**
 * Works out each cat's generation, parents first. A damaged save can make a cat its own ancestor,
 * so any link that would close a loop is removed on the way.
 */
function assignGenerations({ parentA, parentB, generation }: FamilyTree): void {
  const visit = (cat: number): number => {
    generation[cat] = IN_PROGRESS;
    let latest = NO_PARENT;
    for (const links of [parentA, parentB]) {
      const parent = links[cat] as number;
      if (parent === NO_PARENT) continue;
      const known = generation[parent] as number;
      if (known === IN_PROGRESS) links[cat] = NO_PARENT;
      else latest = Math.max(latest, known === UNVISITED ? visit(parent) : known);
    }
    return (generation[cat] = latest + 1);
  };
  for (let cat = 0; cat < generation.length; cat++) {
    if (generation[cat] === UNVISITED) visit(cat);
  }
}

export function buildFamilyTree(keys: readonly number[], parents: ReadonlyMap<number, ParentKeys>): FamilyTree {
  const tree = linkParents(keys, parents);
  assignGenerations(tree);
  return tree;
}

/** Lists each cat's children, as positions. */
export function findChildren({ parentA, parentB }: FamilyTree): number[][] {
  const children = Array.from(parentA, (): number[] => []);
  for (let cat = 0; cat < parentA.length; cat++) {
    const [a, b] = [parentA[cat] as number, parentB[cat] as number];
    children[a]?.push(cat);
    if (b !== a) children[b]?.push(cat);
  }
  return children;
}
