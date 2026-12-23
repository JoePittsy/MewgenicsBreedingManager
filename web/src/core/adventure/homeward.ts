import { LAST_CHAPTER } from '../gameData/areas';
import type { Adventure } from '../model/adventure';
import type { Cat } from '../model/cat';
import type { AreaInfo } from '../model/gameData';
import type { PartyCondition } from './condition';
import { PARTY_SIZE } from './party';
import { goalsAhead, knownNext } from './progress';
import { itemsWith, type RiskKind, weighRisk } from './risk';
import { judge, type Verdict, type Weighed } from './weighing';

/** The share of health that a party needs for that alone to speak for carrying on. */
const ENOUGH_HEALTH = 0.6;
/**
 * For each class that has yet to finish what is ahead. Counts in full from two thirds of health, and not at all below one.
 * The fewer cats there are, the less it counts, down to nothing for a lone cat.
 */
const NEW_CLASS = { weight: 0.08, from: 1 / 3, full: 2 / 3 };
/** Items that have been on an adventure before always break after the last chapter, and half the time before it. */
const WORN_GEAR = -0.04;

export type HomewardKind = RiskKind | 'new' | 'gear';

/** Whether to carry on, rather than go home. */
export interface HomewardAdvice extends Verdict<HomewardKind> {
  /** Where carrying on can lead. */
  ways: readonly AreaInfo[];
  /** The areas ahead that the game keeps count of finishing with each class. */
  goals: readonly AreaInfo[];
}

const shareOf = (value: number) => Math.min(1, Math.max(0, value));

/** Weighs the classes in the party that have yet to finish something ahead. */
function weighClasses(
  { members, health }: PartyCondition,
  goals: readonly AreaInfo[],
  finishedWith: Adventure['finishedWith'],
): Weighed<HomewardKind> {
  const classes = [...new Map(members.map(({ cat }) => [cat.className, cat])).values()];
  const cats = classes.filter(({ className }) => goals.some(({ id }) => !finishedWith[id]?.includes(className)));
  const byHealth = shareOf((health - NEW_CLASS.from) / (NEW_CLASS.full - NEW_CLASS.from));
  const bySize = shareOf((members.length - 1) / (PARTY_SIZE - 1));
  return { kind: 'new', cats, weight: NEW_CLASS.weight * cats.length * byHealth * bySize };
}

/**
 * Says whether a party should carry on after the area it is in, or go home with what it has. This is a rule of thumb of
 * our own. It only looks at the party, never at the map, and gives nothing before the player has opened up what is next.
 */
export function adviseHomeward(
  party: PartyCondition,
  adventure: Adventure,
  isKeeper: (cat: Cat) => boolean,
): HomewardAdvice | null {
  const { area, unlocked, finishedWith } = adventure;
  const ways = knownNext(area, unlocked);
  if (ways.length === 0 || party.members.length === 0) return null;
  const goals = goalsAhead(area, unlocked);
  const breaksGear = ways.some(({ chapter }) => chapter === LAST_CHAPTER) && itemsWith(party, adventure).length > 0;
  const verdict = judge<HomewardKind>([
    ...weighRisk(party, adventure, isKeeper, ENOUGH_HEALTH),
    weighClasses(party, goals, finishedWith),
    { kind: 'gear', cats: [], weight: breaksGear ? WORN_GEAR : 0 },
  ]);
  return { ...verdict, ways, goals };
}
