import type { Cat } from '../model/cat';
import type { Grader } from './grading';

/** The lists of cats that the player can look through. */
export const GROUPS = ['alive', 'exceptional', 'donation', 'fightClub', 'away', 'gone', 'everyone'] as const;
export type GroupId = (typeof GROUPS)[number];

const isAlive = (cat: Cat) => cat.status !== 'gone';

const TESTS: Record<GroupId, (cat: Cat, grader: Grader) => boolean> = {
  alive: isAlive,
  exceptional: (cat, grader) => isAlive(cat) && grader.isExceptional(cat),
  donation: (cat, grader) => isAlive(cat) && grader.donationReasons(cat).length > 0,
  // Cats that can still be sent on an adventure.
  fightClub: (cat) => cat.isAccessible && !cat.hasAdventured,
  away: (cat) => cat.status === 'adventure',
  gone: (cat) => !isAlive(cat),
  everyone: () => true,
};

export function isInGroup(cat: Cat, group: GroupId, grader: Grader): boolean {
  return TESTS[group](cat, grader);
}
