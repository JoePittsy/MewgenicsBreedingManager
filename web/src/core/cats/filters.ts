import type { Cat } from '../model/cat';
import type { RoomId } from '../model/rooms';
import { isDonationCandidate, isExceptional } from './grading';

export type GroupId = 'alive' | 'everyone' | 'adventure' | 'canAdventure' | 'exceptional' | 'donation' | 'gone';

/** What the sidebar is set to: one of the built-in groups, or a room. */
export type CatFilter = GroupId | RoomId;

const isAlive = (cat: Cat) => cat.status !== 'gone';

const GROUPS: Record<GroupId, (cat: Cat) => boolean> = {
  alive: isAlive,
  everyone: () => true,
  adventure: (cat) => cat.status === 'adventure',
  canAdventure: (cat) => cat.isAccessible && !cat.hasAdventured,
  exceptional: (cat) => isAlive(cat) && isExceptional(cat),
  donation: (cat) => isAlive(cat) && isDonationCandidate(cat),
  gone: (cat) => !isAlive(cat),
};

function isGroup(filter: CatFilter): filter is GroupId {
  return Object.hasOwn(GROUPS, filter);
}

export function matchesFilter(cat: Cat, filter: CatFilter): boolean {
  return isGroup(filter) ? GROUPS[filter](cat) : cat.room === filter;
}
