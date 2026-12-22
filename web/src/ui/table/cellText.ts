import { bestClass } from '../../core/adventure/classFit';
import { abilityName, displayName, passiveName } from '../../core/cats/displayNames';
import type { Cat } from '../../core/model/cat';
import { labelMutations } from '../../core/mutations/labels';
import { nameOf, type RowContext } from './row';

export function abilitiesText(cat: Cat): string {
  const passives = cat.passives.map((id, i) => passiveName(id, cat.passiveTiers[i] ?? 1));
  return [...cat.abilities.map(abilityName), ...passives, ...cat.disorders.map(displayName)].join(', ');
}

export function mutationsText(cat: Cat): string {
  return labelMutations([...cat.mutations, ...cat.defects]).join(', ');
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
  return cat.className || (bestClass(cat.totalStats, classes)?.info.name ?? '');
}
