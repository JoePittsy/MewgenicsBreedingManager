import { baseAbility } from '../cats/traits';
import { activeOdds, disorderOdds, type Odds, passiveOdds } from '../genetics/abilityOdds';
import { partOdds } from '../genetics/partOdds';
import type { Cat } from '../model/cat';
import { ratedTraitsOf, type TraitKind } from '../scoring/catTraits';
import type { Wishes } from './goals';

/** Chance, from 0 to 1, that a kitten has each wished trait. Leaves out those that neither parent can pass on. */
export type WishOdds = ReadonlyMap<string, number>;

/** `inbreeding` is the kitten's own. */
export type WishOddsOf = (a: Cat, b: Cat, inbreeding: number) => WishOdds;

const NONE: WishOdds = new Map();

type Found = readonly (readonly [key: string, chance: number])[];

function withPrefix(odds: Odds, toKey: (id: string) => string): Found {
  return [...odds].map(([id, chance]) => [toKey(id), chance]);
}

function findPartOdds(a: Cat, b: Cat, stimulation: number, inbreeding: number): Found {
  return partOdds(a, b, stimulation, inbreeding).map(({ mutation: { group, id, isDefect }, chance }) => [
    isDefect ? `defect:${group}` : `mutation:${group}:${id}`,
    chance,
  ]);
}

/** Prepares to work out the odds for many pairs. Pairs without a wished trait are skipped, which most are. */
export function makeWishOdds(wishes: Wishes, stimulation: number): WishOddsOf {
  const kinds = new Set(Object.keys(wishes).map((key) => key.split(':')[0] as TraitKind));
  const carriers = new Map<Cat, boolean>();
  const isCarrier = (cat: Cat) => {
    let carries = carriers.get(cat);
    if (carries === undefined) carriers.set(cat, (carries = ratedTraitsOf(cat).some(({ key }) => key in wishes)));
    return carries;
  };
  const findOdds = (a: Cat, b: Cat, inbreeding: number): Found => [
    ...(kinds.has('ability') ? withPrefix(activeOdds(a, b, stimulation), (id) => `ability:${baseAbility(id)}`) : []),
    ...(kinds.has('passive') ? withPrefix(passiveOdds(a, b, stimulation), (id) => `passive:${id}`) : []),
    ...(kinds.has('disorder') ? withPrefix(disorderOdds(a, b), (id) => `disorder:${id}`) : []),
    ...(kinds.has('mutation') || kinds.has('defect') ? findPartOdds(a, b, stimulation, inbreeding) : []),
  ];
  return (a, b, inbreeding) => {
    if (!isCarrier(a) && !isCarrier(b)) return NONE;
    const odds = new Map<string, number>();
    for (const [key, chance] of findOdds(a, b, inbreeding)) {
      if (key in wishes && chance > 0) odds.set(key, (odds.get(key) ?? 0) + chance);
    }
    return odds;
  };
}
