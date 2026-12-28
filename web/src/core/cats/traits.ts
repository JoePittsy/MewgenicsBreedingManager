import abilities from '../gameData/abilities.json';
import passives from '../gameData/passives.json';
import wikiAbilities from '../gameData/wikiAbilities.json';
import wikiPassives from '../gameData/wikiPassives.json';
import type { Cat, Mutation } from '../model/cat';
import type { AbilityInfo, WikiAbility } from '../model/gameData';
import { labelMutations } from '../mutations/labels';
import { displayName } from './displayName';

const ABILITIES: Record<string, AbilityInfo> = abilities;
/** Includes disorders. */
const PASSIVES: Record<string, AbilityInfo> = passives;
/** Both are from the Mewgenics wiki, under CC BY-SA 4.0. It has disorders elsewhere, so they are not among these. */
const WIKI_ABILITIES: Record<string, WikiAbility> = wikiAbilities;
const WIKI_PASSIVES: Record<string, WikiAbility> = wikiPassives;

/** Something a cat has, with the game's own name and description. */
export interface Trait {
  name: string;
  /** Empty when the game does not describe it. */
  effect: string;
  /** Only for abilities and passives. `mana` is what this version of it costs. */
  wiki?: Pick<WikiAbility, 'className' | 'mana' | 'picture'>;
}

/** An upgraded ability is a separate one, with a 2 after its id. This gives the id without the upgrade. */
export function baseAbility(id: string): string {
  return id.endsWith('2') && ABILITIES[id.slice(0, -1)] !== undefined ? id.slice(0, -1) : id;
}

export function describeAbility(id: string): Trait {
  const { name, effect } = ABILITIES[id] ?? { name: displayName(id), effect: '' };
  const base = baseAbility(id);
  const wiki = WIKI_ABILITIES[base];
  if (base === id) return { name, effect, wiki };
  return { name: `${name}+`, effect, wiki: wiki && { ...wiki, mana: wiki.upgradedMana ?? wiki.mana } };
}

/** Also describes disorders. */
export function describePassive(id: string, level = 1): Trait {
  const { name, effect, upgraded = effect } = PASSIVES[id] ?? { name: displayName(id), effect: '' };
  const wiki = WIKI_PASSIVES[id];
  return level > 1 ? { name: `${name}+`, effect: upgraded, wiki } : { name, effect, wiki };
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
