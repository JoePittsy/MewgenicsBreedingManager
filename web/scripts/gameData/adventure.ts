import type { AreaInfo, InjuryInfo } from '../../src/core/model/gameData';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, isBlock, textOf } from './gon';
import { describeBonuses, readStatBonuses } from './stats';

/** Injuries in the order that saves count them. */
export function readInjuries(file: GonBlock, findText: FindText): InjuryInfo[] {
  const injuries: InjuryInfo[] = [];
  for (const [, block] of blocksIn(file)) {
    const id = Number(textOf(block, 'id'));
    const stats = block.fields.get('stats');
    const effect = isBlock(stats) ? describeBonuses(stats, readStatBonuses(stats)) : '';
    if (id >= 0) injuries[id] = { name: findText(textOf(block, 'text')), effect };
  }
  return injuries;
}

/** Areas in the order that saves number them. */
export function readAreas(file: GonBlock, findText: FindText): AreaInfo[] {
  const order = file.fields.get('chapter_id_enum');
  const names = file.fields.get('chapter_names');
  if (!Array.isArray(order) || !isBlock(names)) throw new Error('The list of areas has moved');
  return order.map(String).map((id) => ({ id, name: findText(textOf(names, id)) || id }));
}
