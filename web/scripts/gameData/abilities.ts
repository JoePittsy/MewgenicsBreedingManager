import type { AbilityInfo } from '../../src/core/model/gameData';
import type { StatValues } from '../../src/core/model/stats';
import type { FindText } from './gameText';
import { blocksIn, type GonBlock, isBlock, textOf } from './gon';
import { describeBonuses, readStatBonuses } from './stats';
import { readStrengths } from './strengths';

/** Finds a text field, looking in the ability this one is a variant of if it has none of its own. */
function findField(abilities: ReadonlyMap<string, GonBlock>, id: string, field: string): string | undefined {
  const block = abilities.get(id);
  if (!block) return undefined;
  const meta = block.fields.get('meta');
  const found = textOf(isBlock(meta) ? meta : block, field);
  const parent = textOf(block, 'variant_of');
  return found ?? (parent && parent !== id ? findField(abilities, parent, field) : undefined);
}

function statsOf(block: GonBlock | undefined): StatValues {
  const stats = block?.fields.get('stats');
  return isBlock(stats) ? readStatBonuses(stats) : [];
}

const hasAny = (stats: StatValues) => stats.some((stat) => stat !== 0);

/** Text for an ability, after any stats it gives. Most movement only has a prompt such as `{he} jump`, which is no use. */
function describe(block: GonBlock, text: string): string {
  const bonuses = describeBonuses(block, statsOf(block));
  return [bonuses, text.startsWith('{he}') ? '' : text].filter(Boolean).join('. ');
}

/** Describes every ability that has a name. A passive has a block for each of its levels, called `1` and `2`. */
export function readAbilities(files: readonly GonBlock[], findText: FindText): Record<string, AbilityInfo> {
  const abilities = new Map(files.flatMap(blocksIn));
  const infos: Record<string, AbilityInfo> = {};
  for (const [id, block] of abilities) {
    const name = findText(findField(abilities, id, 'name'));
    if (!name) continue;
    const first = block.fields.get('1');
    const second = block.fields.get('2');
    const effect = describe(isBlock(first) ? first : block, findText(findField(abilities, id, 'desc')));
    const upgraded = isBlock(second) ? describe(second, findText(textOf(second, 'desc'))) : '';
    const isCollarless = findField(abilities, id, 'class') === 'Colorless';
    const goodFor = readStrengths(abilities, id);
    const stats = isBlock(first) ? statsOf(first) : [];
    const upgradedStats = isBlock(second) ? statsOf(second) : [];
    infos[id] = {
      name,
      effect,
      ...(upgraded && { upgraded }),
      ...(isCollarless && { isCollarless }),
      ...(goodFor.length > 0 && { goodFor }),
      ...(hasAny(stats) && { stats }),
      ...(hasAny(upgradedStats) && { upgradedStats }),
    };
  }
  return infos;
}
