import type { Adventure } from '../model/adventure';
import type { Cat } from '../model/cat';
import type { PartyCondition } from './condition';
import { hasHardPathAhead } from './progress';
import { type RiskKind, weighRisk } from './risk';
import { judge, type Verdict } from './weighing';

/** The share of health that a party needs for that alone to speak for the hard path. More than for carrying on. */
const ENOUGH_HEALTH = 0.7;
/** The hard path always has one more fight, so one more level, and better items. */
const REWARD = 0.1;

export type HardPathKind = RiskKind | 'reward';

/**
 * Says whether a party should take the hard path of the area it is in. This is a rule of thumb of our own. It only looks
 * at the party, never at the map, so it cannot tell when the party is already past that choice.
 */
export function adviseHardPath(
  party: PartyCondition,
  adventure: Adventure,
  isKeeper: (cat: Cat) => boolean,
): Verdict<HardPathKind> | null {
  if (!hasHardPathAhead(adventure) || party.members.length === 0) return null;
  return judge<HardPathKind>([
    { kind: 'reward', cats: [], weight: REWARD },
    ...weighRisk(party, adventure, isKeeper, ENOUGH_HEALTH),
  ]);
}
