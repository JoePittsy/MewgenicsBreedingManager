import type { Cat } from '../core/model/cat';
import type { Save } from '../core/model/save';

/** A save with only its new and changed cats. Copying every cat to the page would make it stutter. */
export interface SaveChanges extends Omit<Save, 'cats'> {
  /** Keys of all cats, in order. */
  keys: readonly number[];
  changed: readonly Cat[];
}

type CatMap = ReadonlyMap<number, Cat>;

function isSameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => item === b[i]);
}

function isSameCat(a: Cat, b: Cat | undefined): boolean {
  return b !== undefined && (Object.keys(a) as (keyof Cat)[]).every((field) => isSameValue(a[field], b[field]));
}

export function byKey(cats: readonly Cat[]): CatMap {
  return new Map(cats.map((cat) => [cat.key, cat]));
}

/** Leaves out the cats that are the same as in `previous`. */
export function findChanges({ cats, ...rest }: Save, previous: CatMap): SaveChanges {
  return {
    ...rest,
    keys: cats.map((cat) => cat.key),
    changed: cats.filter((cat) => !isSameCat(cat, previous.get(cat.key))),
  };
}

/** Puts a full save back together. Unchanged cats stay the same objects, so nothing redraws them. */
export function applyChanges({ keys, changed, ...rest }: SaveChanges, previous: CatMap): Save {
  const updates = byKey(changed);
  const cats = keys.map((key) => (updates.get(key) ?? previous.get(key)) as Cat);
  return { ...rest, cats };
}
