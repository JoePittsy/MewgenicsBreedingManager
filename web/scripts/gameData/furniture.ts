import type { FurnitureInfo } from '../../src/core/model/gameData';
import { HOUSE_STATS, type HouseStat } from '../../src/core/model/houseStats';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, textOf } from './gon';

/** The game's files call mutation "evolution". */
const FIELDS: Record<HouseStat, string> = {
  comfort: 'Comfort',
  stimulation: 'Stimulation',
  appeal: 'Appeal',
  health: 'Health',
  mutation: 'Evolution',
};

export function readFurniture(file: GonBlock, findText: FindText): Record<string, FurnitureInfo> {
  const infos: Record<string, FurnitureInfo> = {};
  for (const [id, block] of blocksIn(file)) {
    const effect = findText(textOf(block, 'desc'));
    const values = HOUSE_STATS.map((stat) => [stat, Number(textOf(block, FIELDS[stat]) ?? 0)] as const);
    infos[id] = {
      name: findText(textOf(block, 'name')) || id,
      ...(effect && { effect }),
      stats: Object.fromEntries(values.filter(([, value]) => value !== 0)),
    };
  }
  return infos;
}
