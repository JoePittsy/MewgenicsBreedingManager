import type { PartyCondition } from '../../core/adventure/condition';
import { adviseRoute, type RouteReason } from '../../core/adventure/routes';
import { areaName } from '../../core/gameData/areas';
import type { RouteInfo } from '../../core/model/gameData';
import { capitalised } from '../../core/text';
import { inWords, listNames, percent } from '../shared/format';
import styles from './Adventure.module.css';

type Explain = (names: string, party: PartyCondition) => string;

/** Says what it is about the party, rather than what waits for it. */
const REASONS: Record<RouteReason['kind'], Explain> = {
  holy: (names) => `Holy abilities do more there: ${names}.`,
  area: (names) => `Hitting several at once does more there: ${names}.`,
  lingering: (names) => `Poison, bleeding and burns do more there: ${names}.`,
  ground: (names) => `Changing the ground does more there: ${names}.`,
  hurt: (_, { health }) => `The party has ${percent(health)} of its health left.`,
  small: (_, { members }) => `There ${members.length === 1 ? 'is only one cat' : `are only ${inWords(members.length)} cats`}.`,
};

/** The last area of a route is the one people know it by. */
const goalOf = ({ areas }: RouteInfo) => areaName(areas.at(-1) ?? '');
const startOf = ({ areas }: RouteInfo) => areaName(areas[0] ?? '');

function Reasons({ reasons, party }: { reasons: readonly RouteReason[]; party: PartyCondition }) {
  return (
    <ul className={styles.reasons}>
      {reasons.map(({ kind, cats }) => (
        <li key={kind}>{REASONS[kind](listNames(cats.map(({ name }) => name)), party)}</li>
      ))}
    </ul>
  );
}

/** Which way suits the party, for a player who has yet to choose. */
export function RouteChoice({ party }: { party: PartyCondition }) {
  const advice = adviseRoute(party);
  if (!advice) return null;
  const { best, other, isClear, reasons, against } = advice;
  return (
    <section className={styles.route}>
      <h2>Go for {goalOf(best)}</h2>
      <div>
        <p>
          Take the way through {startOf(best)}. {!isClear && 'There isn’t much in it. '}
          {other.isHard && `${capitalised(goalOf(other))} is the harder way.`}
        </p>
        <Reasons reasons={reasons} party={party} />
      </div>
      {against.length > 0 && (
        <div>
          <p>What speaks for {goalOf(other)}:</p>
          <Reasons reasons={against} party={party} />
        </div>
      )}
      <p className={styles.note}>
        This is our own rule of thumb, based on your cats’ abilities and health. It doesn’t look at your map.
      </p>
    </section>
  );
}
