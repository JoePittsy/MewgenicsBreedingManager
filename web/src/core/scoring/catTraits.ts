import { baseAbility, describeAbility, describePassive, type Trait } from '../cats/traits';
import { MUTATIONS } from '../gameData/mutations';
import type { Cat } from '../model/cat';
import { nameMutation } from '../mutations/labels';
import { describeMutation } from '../mutations/readMutations';
import { MUTATION_SLOTS } from '../mutations/slots';

export const TRAIT_KINDS = ['ability', 'passive', 'disorder', 'mutation', 'defect'] as const;
export type TraitKind = (typeof TRAIT_KINDS)[number];

/** Something a cat can be given points for. Upgrades and the side of the body make no difference. */
export interface RatedTrait extends Trait {
  /** Such as `mutation:legs:401`. The same for every cat that has it. */
  key: string;
  kind: TraitKind;
}

/** Every cat has a basic attack, so there is nothing to choose between them. */
const BASIC = /^basic/i;

function findTraits(cat: Cat): RatedTrait[] {
  const special = cat.abilities.filter((id) => !BASIC.test(id)).map(baseAbility);
  const traits: RatedTrait[] = [
    ...special.map((id) => ({ key: `ability:${id}`, kind: 'ability' as const, ...describeAbility(id) })),
    ...cat.passives.map((id) => ({ key: `passive:${id}`, kind: 'passive' as const, ...describePassive(id) })),
    ...cat.disorders.map((id) => ({ key: `disorder:${id}`, kind: 'disorder' as const, ...describePassive(id) })),
    ...cat.mutations.map((mutation) => ({
      key: `mutation:${mutation.group}:${mutation.id}`,
      kind: 'mutation' as const,
      name: nameMutation(mutation),
      effect: mutation.effect,
    })),
    // The game gives every defect of a body part the same name.
    ...cat.defects.map(({ group, name }) => ({ key: `defect:${group}`, kind: 'defect' as const, name, effect: '' })),
  ];
  return [...new Map(traits.map((trait) => [trait.key, trait])).values()];
}

const known = new WeakMap<Cat, readonly RatedTrait[]>();

export function ratedTraitsOf(cat: Cat): readonly RatedTrait[] {
  let traits = known.get(cat);
  if (!traits) known.set(cat, (traits = findTraits(cat)));
  return traits;
}

export interface TraitCount extends RatedTrait {
  /** How many of the cats have it. */
  count: number;
}

/** Every trait that any of the cats have, by name. */
export function countTraits(cats: readonly Cat[]): TraitCount[] {
  const counts = new Map<string, TraitCount>();
  for (const trait of cats.flatMap(ratedTraitsOf)) {
    const found = counts.get(trait.key);
    if (found) found.count++;
    else counts.set(trait.key, { ...trait, count: 1 });
  }
  return [...counts.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Describes a trait by its key alone, for when no cat may have it any more. */
export function describeTraitKey(key: string): Trait {
  const [kind, id = '', number] = key.split(':');
  if (kind === 'ability') return describeAbility(id);
  if (kind === 'passive' || kind === 'disorder') return describePassive(id);
  const slot = MUTATION_SLOTS.find(({ group }) => group === id);
  if (!slot) return { name: id, effect: '' };
  if (kind === 'defect') return { name: `${slot.groupLabel} Birth Defect`, effect: '' };
  const info = MUTATIONS[slot.list][Number(number)] ?? { name: '', effect: '', stats: null, isDefect: false };
  const mutation = describeMutation({ slot, id: Number(number), info, slots: [] });
  return { name: nameMutation(mutation), effect: mutation.effect };
}
