import type { Cat } from '../model/cat';
import type { Grader } from './grading';

export type GroupId = 'everyone' | 'alive' | 'exceptional' | 'donation' | 'fightClub' | 'away' | 'gone';

/** What the sidebar is set to: one of the built-in groups, or a room. */
export type CatFilter = GroupId | `room:${string}`;

const isAlive = (cat: Cat) => cat.status !== 'gone';

const GROUPS: Record<GroupId, (cat: Cat, grader: Grader) => boolean> = {
  everyone: () => true,
  alive: isAlive,
  exceptional: (cat, grader) => isAlive(cat) && grader.isExceptional(cat),
  donation: (cat, grader) => isAlive(cat) && grader.donationReasons(cat).length > 0,
  // Cats that can still be sent on an adventure.
  fightClub: (cat) => cat.isAccessible && !cat.hasAdventured,
  away: (cat) => cat.status === 'adventure',
  gone: (cat) => !isAlive(cat),
};

export function matchesFilter(cat: Cat, filter: CatFilter, grader: Grader): boolean {
  const [group, room] = filter.split(':');
  return room === undefined ? GROUPS[group as GroupId](cat, grader) : cat.room === room;
}
