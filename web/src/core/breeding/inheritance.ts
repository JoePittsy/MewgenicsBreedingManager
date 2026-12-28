import { describeAbility, describeMutations, describePassive, type Trait } from '../cats/traits';
import { activeOdds, disorderOdds, type Odds, passiveOdds } from '../genetics/abilityOdds';
import { type PartOdds, partOdds } from '../genetics/partOdds';
import type { Cat } from '../model/cat';

/** Something a kitten may inherit. */
export interface Heirloom extends Trait {
  /** From 0 to 1. */
  chance: number;
}

/** Everything a kitten may inherit, most likely first. */
export interface Inheritance {
  abilities: Heirloom[];
  passives: Heirloom[];
  mutations: Heirloom[];
  disorders: Heirloom[];
  defects: Heirloom[];
}

function mostLikelyFirst(heirlooms: Heirloom[]): Heirloom[] {
  return heirlooms.filter(({ chance }) => chance > 0).sort((x, y) => y.chance - x.chance || x.name.localeCompare(y.name));
}

function describeOdds(odds: Odds, describe: (id: string) => Trait): Heirloom[] {
  return mostLikelyFirst([...odds].map(([id, chance]) => ({ ...describe(id), chance })));
}

function describeParts(odds: readonly PartOdds[], isDefect: boolean): Heirloom[] {
  const wanted = odds.filter(({ mutation }) => mutation.isDefect === isDefect);
  const traits = describeMutations(wanted.map(({ mutation }) => mutation));
  return mostLikelyFirst(traits.map((trait, i) => ({ ...trait, chance: wanted[i]?.chance ?? 0 })));
}

/** Works out what a pair's kitten may inherit. `inbreeding` is the kitten's own. */
export function inheritanceOf(a: Cat, b: Cat, stimulation: number, inbreeding: number): Inheritance {
  const parts = partOdds(a, b, stimulation, inbreeding);
  return {
    abilities: describeOdds(activeOdds(a, b, stimulation), describeAbility),
    passives: describeOdds(passiveOdds(a, b, stimulation), (id) => describePassive(id)),
    disorders: describeOdds(disorderOdds(a, b), (id) => describePassive(id)),
    mutations: describeParts(parts, false),
    defects: describeParts(parts, true),
  };
}
