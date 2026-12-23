import type { Trait } from '../cats/traits';
import { displayName } from '../cats/displayName';
import injuries from '../gameData/injuries.json';
import { describeItem } from '../gameData/items';
import type { ItemInfo } from '../model/gameData';

const UNKNOWN_INJURY = { name: 'Injury', effect: '' };

export interface Item extends ItemInfo {
  /** The game's name for it. */
  id: string;
}

/** Lists what there is several of only once, with how many there are. */
function countEqual(traits: readonly Trait[]): Trait[] {
  const counts = new Map<string, number>();
  for (const { name } of traits) counts.set(name, (counts.get(name) ?? 0) + 1);
  const firsts = traits.filter(({ name }, i) => traits.findIndex((trait) => trait.name === name) === i);
  return firsts.map((trait) => {
    const count = counts.get(trait.name) ?? 1;
    return count > 1 ? { ...trait, name: `${trait.name} ×${count}` } : trait;
  });
}

export function describeItems(ids: readonly string[]): Item[] {
  return ids.map((id) => ({ id, ...describeItem(id) }));
}

/** Injuries are saved by their position in the game's list. */
export function describeInjuries(positions: readonly number[]): Trait[] {
  return countEqual(positions.map((position) => injuries[position] ?? UNKNOWN_INJURY));
}

/** Turns the game's names for effects into ones for people: `AddStartingMana 5` becomes "+5 Starting Mana". */
export function describeEffect(effect: string): string {
  const [, added, id = effect, amount = ''] = /^(Add(?=[A-Z]))?(\w+?)(?: (-?\d+))?$/.exec(effect) ?? [];
  const name = displayName(id);
  if (added && amount) return `${amount.startsWith('-') ? '' : '+'}${amount} ${name}`;
  return `${name} ${amount}`.trim();
}
