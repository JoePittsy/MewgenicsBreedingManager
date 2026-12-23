import type { ItemInfo } from '../../src/core/model/gameData';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, textOf } from './gon';
import { describeBonuses, readStatBonuses } from './stats';

/** Items are at the top of a file, or inside the set they belong to. Only they say what kind they are. */
function findItems(block: GonBlock): [string, GonBlock][] {
  return blocksIn(block).flatMap(([id, child]): [string, GonBlock][] =>
    textOf(child, 'kind') === undefined ? findItems(child) : [[id, child]],
  );
}

/** A few items roll their numbers when they are found. The game's files then only hold a formula with `aux` in it. */
function withoutRolled(block: GonBlock): GonBlock {
  const fixed = [...block.fields].filter(([, value]) => typeof value !== 'string' || !/\baux\b/.test(value));
  return { ...block, fields: new Map(fixed) };
}

/** An item can belong to one set or to a list of them. */
function readSets(block: GonBlock): string[] {
  const sets = block.fields.get('set') ?? [];
  return [sets].flat().filter((set) => typeof set === 'string');
}

export function readItems(files: readonly GonBlock[], findText: FindText): Record<string, ItemInfo> {
  const infos: Record<string, ItemInfo> = {};
  for (const [id, item] of files.flatMap(findItems)) {
    const block = withoutRolled(item);
    // Syringes are named after the ability they hold, which only the save knows.
    const name = findText(textOf(block, 'name')).replace(/^\{\w+\} /, '');
    if (!name) continue;
    const stats = readStatBonuses(block);
    const text = findText(textOf(block, 'desc'));
    // The text of an item that teaches an ability is only a gap for that ability.
    const effect = [describeBonuses(block, stats), text.includes('{str_aux') ? '' : text].filter(Boolean).join('. ');
    const sets = readSets(block);
    infos[id] = { name, effect, ...(stats.some((stat) => stat !== 0) && { stats }), ...(sets.length > 0 && { sets }) };
  }
  return infos;
}
