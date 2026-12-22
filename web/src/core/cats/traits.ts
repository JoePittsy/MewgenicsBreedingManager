import abilities from '../gameData/abilities.json';
import passives from '../gameData/passives.json';
import type { Cat, Mutation } from '../model/cat';
import type { AbilityInfo } from '../model/gameData';
import { labelMutations } from '../mutations/labels';
import { displayName } from './displayName';

const ABILITIES: Record<string, AbilityInfo> = abilities;
/** Includes disorders. */
const PASSIVES: Record<string, AbilityInfo> = passives;

/** Something a cat has, with the game's own name and description. */
export interface Trait {
  name: string;
  /** Empty when the game does not describe it. */
  effect: string;
}

/** An upgraded ability is a separate one, with a 2 after its id. This gives the id without the upgrade. */
export function baseAbility(id: string): string {
  return id.endsWith('2') && ABILITIES[id.slice(0, -1)] !== undefined ? id.slice(0, -1) : id;
}

export function describeAbility(id: string): Trait {
  const { name, effect } = ABILITIES[id] ?? { name: displayName(id), effect: '' };
  return { name: baseAbility(id) === id ? name : `${name}+`, effect };
}

/** Also describes disorders. */
export function describePassive(id: string, level = 1): Trait {
  const { name, effect, upgraded = effect } = PASSIVES[id] ?? { name: displayName(id), effect: '' };
  return level > 1 ? { name: `${name}+`, effect: upgraded } : { name, effect };
}

export function describeMutations(mutations: readonly Mutation[]): Trait[] {
  const labels = labelMutations(mutations);
  return mutations.map(({ effect }, i) => ({ name: labels[i] ?? '', effect }));
}

export interface CatTraits {
  abilities: readonly Trait[];
  passives: readonly Trait[];
  disorders: readonly Trait[];
  mutations: readonly Trait[];
  defects: readonly Trait[];
}

/** The table, search and details all need these, so they are kept for as long as the cat is. */
const known = new WeakMap<Cat, CatTraits>();

export function traitsOf(cat: Cat): CatTraits {
  let traits = known.get(cat);
  if (!traits) {
    traits = {
      abilities: cat.abilities.map(describeAbility),
      passives: cat.passives.map((id, i) => describePassive(id, cat.passiveTiers[i])),
      disorders: cat.disorders.map((id) => describePassive(id)),
      mutations: describeMutations(cat.mutations),
      defects: describeMutations(cat.defects),
    };
    known.set(cat, traits);
  }
  return traits;
}
