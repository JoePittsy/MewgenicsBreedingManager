import { findArea, isGoal, LAST_CHAPTER } from '../gameData/areas';
import type { Adventure } from '../model/adventure';
import type { AreaInfo } from '../model/gameData';

/** Whether the boss of the area is beaten. Only then can a party go home or carry on. */
export const isCleared = ({ area, party }: Adventure) => party.some(({ areasCleared }) => areasCleared.includes(area));

/** Areas that a party can carry on to, as far as the player has opened them up. The rest is left for them to find out. */
export function knownNext(area: string, unlocked: readonly string[]): AreaInfo[] {
  const ids = findArea(area)?.next ?? [];
  return ids.filter((id) => unlocked.includes(id)).flatMap((id) => findArea(id) ?? []);
}

/** The next areas on every way ahead that the game keeps count of finishing with each class. */
export function goalsAhead(area: string, unlocked: readonly string[]): AreaInfo[] {
  return knownNext(area, unlocked).flatMap((next) => (isGoal(next) ? [next] : goalsAhead(next.id, unlocked)));
}

/** Whether the area can still have a hard path to take. Those come before the boss, and never in the last chapter. */
export function hasHardPathAhead(adventure: Adventure): boolean {
  const { chapter = LAST_CHAPTER } = findArea(adventure.area) ?? {};
  return adventure.hasHardPaths && chapter < LAST_CHAPTER && !isCleared(adventure);
}
