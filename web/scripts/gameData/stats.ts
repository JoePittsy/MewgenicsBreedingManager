import { STATS, type StatValues } from '../../src/core/model/stats';
import { type GonBlock, textOf } from './gon';

/** The game names stats as `str`, `dex` and so on. */
export const STAT_KEYS = STATS.map((stat) => stat.toLowerCase());

/** What a block can give besides stats, and what the game calls it. */
const EXTRAS = { shield: 'Shield', divine_shield: 'Holy Shield' };

function numberIn(block: GonBlock, field: string): number {
  const value = Number(textOf(block, field) ?? 0);
  if (Number.isNaN(value)) throw new Error(`Expected a number for ${field}`);
  return value;
}

export function readStatBonuses(block: GonBlock): StatValues {
  return STAT_KEYS.map((key) => numberIn(block, key));
}

/** Lists stat changes and shields the way the game does, such as `+1 STR, -2 CON`. */
export function describeBonuses(block: GonBlock, stats: StatValues): string {
  const amounts = [
    ...stats.map((amount, i) => [amount, STATS[i]] as const),
    ...Object.entries(EXTRAS).map(([field, name]) => [numberIn(block, field), name] as const),
  ];
  const changes = amounts.filter(([amount]) => amount !== 0);
  return changes.map(([amount, name]) => `${amount > 0 ? '+' : ''}${amount} ${name}`).join(', ');
}
