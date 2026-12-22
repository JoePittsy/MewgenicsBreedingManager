import type { HouseStat } from '../../core/model/houseStats';
import type { Tone } from '../shared/tones';

export const STAT_NAMES: Record<HouseStat, string> = {
  comfort: 'Comfort',
  stimulation: 'Stimulation',
  appeal: 'Appeal',
  health: 'Health',
  mutation: 'Mutation',
};

export function statValueTone(value: number): Tone | undefined {
  if (value === 0) return 'muted';
  return value < 0 ? 'bad' : undefined;
}
