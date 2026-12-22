import type { CatFilter, GroupId } from '../core/cats/filters';
import { roomName } from '../core/cats/labels';

export const GROUP_NAMES: Record<GroupId, string> = {
  everyone: 'All cats',
  alive: 'Alive cats',
  exceptional: 'Exceptional',
  donation: 'Donation candidates',
  fightClub: 'Fight Club',
  away: 'On adventure',
  gone: 'Gone',
};

export function filterName(filter: CatFilter): string {
  const [group, room] = filter.split(':');
  return room === undefined ? GROUP_NAMES[group as GroupId] : roomName(room);
}
