import type { ItemSet } from '../../src/core/model/gameData';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, textOf } from './gon';
import { describeBonuses, readStatBonuses } from './stats';

/** Reads what a cat gets for wearing several items of one set. */
export function readItemSets(file: GonBlock, findText: FindText): Record<string, ItemSet> {
  const sets = blocksIn(file).map(([id, block]): [string, ItemSet] => {
    const stats = readStatBonuses(block);
    const effect = [describeBonuses(block, stats), findText(textOf(block, 'desc'))].filter(Boolean).join('. ');
    const name = findText(textOf(block, 'name')).replace(/ Set Bonus!?$/, '');
    const pieces = Number(textOf(block, 'pieces_required'));
    return [id, { name, effect, pieces, ...(stats.some((stat) => stat !== 0) && { stats }) }];
  });
  return Object.fromEntries(sets);
}
