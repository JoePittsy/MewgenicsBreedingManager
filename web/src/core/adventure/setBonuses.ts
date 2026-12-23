import { describeItem } from '../gameData/items';
import { findItemSet } from '../gameData/itemSets';
import type { Cat } from '../model/cat';
import type { ItemSet } from '../model/gameData';

/** The Rune of Perthro counts towards the set of every other item. */
const ANY_SET = '*';
/** A passive that lowers how many pieces a set needs: by one, or by two once upgraded. */
const FEWER_PIECES = 'ItemProxy';

export interface SetProgress extends ItemSet {
  id: string;
  worn: number;
  /** How many pieces this cat needs, which can be fewer than usual. */
  needed: number;
  isActive: boolean;
}

export const setsOf = (item: string): readonly string[] => describeItem(item).sets ?? [];

const countsTowards = (item: string, set: string) => setsOf(item).some((id) => id === set || id === ANY_SET);

function piecesSpared({ passives, passiveTiers }: Cat): number {
  const position = passives.indexOf(FEWER_PIECES);
  if (position < 0) return 0;
  return (passiveTiers[position] ?? 1) > 1 ? 2 : 1;
}

/** Lists the sets that a cat wears more than one piece of, or enough of for the bonus. Those with a bonus come first. */
export function findSets(cat: Cat, items: readonly string[]): SetProgress[] {
  const spared = piecesSpared(cat);
  const sets = [...new Set(items.flatMap(setsOf))].flatMap((id): SetProgress[] => {
    const set = findItemSet(id);
    if (!set) return [];
    const worn = items.filter((item) => countsTowards(item, id)).length;
    const needed = Math.max(1, set.pieces - spared);
    return [{ ...set, id, worn, needed, isActive: worn >= needed }];
  });
  const started = sets.filter(({ worn, isActive }) => isActive || worn > 1);
  return started.sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

/** Whether an item is one of the pieces that give a cat a bonus. */
export function givesBonus(item: string, sets: readonly SetProgress[]): boolean {
  return sets.some(({ id, isActive }) => isActive && countsTowards(item, id));
}
