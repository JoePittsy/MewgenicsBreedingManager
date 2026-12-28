import type { Cat } from '../model/cat';

type CatsByKey = ReadonlyMap<number, Cat>;

/** Follows a link from cat to cat, one generation at a time. Each cat is listed once, where it is closest. */
function findGenerations(cat: Cat, cats: CatsByKey, link: (cat: Cat) => readonly (number | null)[], most: number): Cat[][] {
  const seen = new Set([cat.key]);
  const generations: Cat[][] = [];
  for (let current = [cat]; generations.length < most; ) {
    const next: Cat[] = [];
    for (const key of current.flatMap(link)) {
      const relative = cats.get(key ?? -1);
      if (!relative || seen.has(relative.key)) continue;
      seen.add(relative.key);
      next.push(relative);
    }
    if (next.length === 0) break;
    generations.push(next);
    current = next;
  }
  return generations;
}

/** Parents, then grandparents, and so on. */
export function findAncestors(cat: Cat, cats: CatsByKey): Cat[][] {
  return findGenerations(cat, cats, ({ parents }) => parents, 8);
}

/** Children, then grandchildren. */
export function findDescendants(cat: Cat, cats: CatsByKey): Cat[][] {
  return findGenerations(cat, cats, ({ children }) => children, 2);
}
