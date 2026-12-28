import { bestClass } from '../../core/adventure/classFit';
import { type Trait, traitsOf } from '../../core/cats/traits';
import { className } from '../../core/gameData/classes';
import type { Cat } from '../../core/model/cat';
import { nameOf, type RowContext } from './row';

function listNames(...groups: (readonly Trait[])[]): string {
  return groups.flat().map((trait) => trait.name).join(', ');
}

export function abilitiesText(cat: Cat): string {
  const { abilities, passives, disorders } = traitsOf(cat);
  return listNames(abilities, passives, disorders);
}

export function mutationsText(cat: Cat): string {
  const { mutations, defects } = traitsOf(cat);
  return listNames(mutations, defects);
}

export function relationsText(cat: Cat, context: RowContext): string {
  const lover = nameOf(cat.loverKey, context);
  const hater = nameOf(cat.haterKey, context);
  return [lover && `Loves ${lover}`, hater && `Hates ${hater}`].filter(Boolean).join(', ');
}

export function parentsText(cat: Cat, context: RowContext): string {
  return cat.parents.map((key) => nameOf(key, context)).filter(Boolean).join(' × ') || 'Stray';
}

/** The cat's class, or for one that has none yet, the class that would suit it best. */
export function classText(cat: Cat, { classes }: RowContext): string {
  return className(cat.className) || (bestClass(cat.totalStats, classes)?.info.name ?? '');
}
