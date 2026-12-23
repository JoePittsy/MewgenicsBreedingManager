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

/** Finds every map that an area has an exit to. */
function exitsIn(block: GonBlock): string[] {
  const own = textOf(block, 'next_map');
  return [...(own ? [own.replace('.gon', '')] : []), ...blocksIn(block).flatMap(([, child]) => exitsIn(child))];
}

/** Areas in the order that saves number them. Only those on the game's own map are part of an act. */
export function readAreas(file: GonBlock, readMap: (area: string) => GonBlock, findText: FindText): AreaInfo[] {
  const order = file.fields.get('chapter_id_enum');
  const names = file.fields.get('chapter_names');
  const hints = file.fields.get('pause_menu_completion_hints');
  const flags = isBlock(hints) ? hints.fields.get('map_areas') : undefined;
  if (!Array.isArray(order) || !isBlock(names) || !isBlock(flags)) throw new Error('The list of areas has moved');
  const placeOf = (map: GonBlock) => ({ act: textOf(map, 'act'), chapter: Number(textOf(map, 'chapter')) });
  return order.map(String).map((id) => {
    const name = findText(textOf(names, id)) || id;
    const flag = textOf(flags, id);
    if (!flag) return { id, name };
    const map = readMap(id);
    const { act, chapter } = placeOf(map);
    // The first area also leads to the other acts, which is not carrying on.
    const next = [...new Set(exitsIn(map))].filter((exit) => {
      const place = placeOf(readMap(exit));
      return place.act === act && place.chapter === chapter + 1;
    });
    return { id, name, chapter, next, flag };
  });
}
