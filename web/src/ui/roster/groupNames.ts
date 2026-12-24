import type { GroupId } from '../../core/cats/filters';

export const GROUP_NAMES: Record<GroupId, string> = {
  alive: 'Alive',
  exceptional: 'Best',
  donation: 'Weakest',
  canAdventure: 'Can adventure',
  away: 'On adventure',
  gone: 'Gone',
  everyone: 'Everyone',
};

/** For the names that leave something out. */
export const GROUP_HINTS: Partial<Record<GroupId, string>> = {
  canAdventure: 'In the house, not retired and not a kitten',
  gone: 'Dead or donated',
};
