import type { ClassInfo } from '../../src/core/model/gameData';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, isBlock, textOf } from './gon';
import { readStatBonuses, STAT_KEYS } from './stats';

const NO_BONUSES: GonBlock = { fields: new Map(), comment: '' };

export function readClasses(files: readonly GonBlock[], findText: FindText): ClassInfo[] {
  return files.flatMap(blocksIn).flatMap(([id, block]) => {
    const growth = block.fields.get('levelup_stats');
    if (!Array.isArray(growth)) return [];
    const meta = block.fields.get('meta');
    const bonuses = block.fields.get('stat_mods');
    return [
      {
        id,
        name: (isBlock(meta) && findText(textOf(meta, 'name'))) || id,
        bonuses: readStatBonuses(isBlock(bonuses) ? bonuses : NO_BONUSES),
        growth: growth.map((stat) => STAT_KEYS.indexOf(String(stat))).filter((stat) => stat >= 0),
      },
    ];
  });
}
