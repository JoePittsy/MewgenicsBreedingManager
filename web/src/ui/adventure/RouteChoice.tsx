import type { PartyCondition } from '../../core/adventure/condition';
import { adviseRoute, type RouteReason } from '../../core/adventure/routes';
import { areaName } from '../../core/gameData/areas';
import { className } from '../../core/gameData/classes';
import type { Cat } from '../../core/model/cat';
import type { Adventure } from '../../core/model/adventure';
import type { RouteInfo } from '../../core/model/gameData';
import { capitalised } from '../../core/text';
import { inWords, listNames, percent } from '../shared/format';
import styles from './Adventure.module.css';

type Explain = (cats: readonly Cat[], party: PartyCondition) => string;

const CHOICES = new Intl.ListFormat('en-GB', { type: 'disjunction' });
const withClass = ({ className: id }: Cat) => (id ? `a ${className(id)}` : 'a cat without a class');
const namesOf = (cats: readonly Cat[]) => listNames(cats.map(({ name }) => name));

/** Says what it is about the party, rather than what waits for it. */
const REASONS: Record<RouteReason['kind'], Explain> = {
  new: (cats) => `Not finished yet with ${CHOICES.format(cats.map(withClass))}.`,
  holy: (cats) => `Holy abilities do more there: ${namesOf(cats)}.`,
  area: (cats) => `Hitting several at once does more there: ${namesOf(cats)}.`,
  lingering: (cats) => `Poison, bleeding and burns do more there: ${namesOf(cats)}.`,
  ground: (cats) => `Changing the ground does more there: ${namesOf(cats)}.`,
  hurt: (_, { health }) => `The party has ${percent(health)} of its health left.`,
  small: (_, { members }) => `There ${members.length === 1 ? 'is only one cat' : `are only ${inWords(members.length)} cats`}.`,
};

/** The last area of a route is the one people know it by. */
const goalOf = ({ areas }: RouteInfo) => areaName(areas.at(-1) ?? '');
const startOf = ({ areas }: RouteInfo) => areaName(areas[0] ?? '');

function describeHard({ outlook }: PartyCondition): string {
  return outlook === 'good' ? 'It is the harder way, but your party is in good shape.' : 'It is the harder way.';
}

function Reasons({ reasons, party }: { reasons: readonly RouteReason[]; party: PartyCondition }) {
  return (
    <ul className={styles.reasons}>
      {reasons.map(({ kind, cats }) => (
        <li key={kind}>{REASONS[kind](cats, party)}</li>
      ))}
    </ul>
  );
}

/** Explains why there is no advice, for a player who has already chosen. */
export function RouteTaken({ route }: { route: RouteInfo }) {
  return (
    <section className={styles.route}>
      <h2>On to {goalOf(route)}</h2>
      <p>
        The paths split in the Alley, and {startOf(route)} {route.isHard ? 'leads' : 'lead'} only to {goalOf(route)}. Next time you are in the Alley, you
        can see here which path suits your party.
      </p>
    </section>
  );
}

interface RouteChoiceProps {
  party: PartyCondition;
  finishedWith: Adventure['finishedWith'];
}

/** Which way suits the party, for a player who has yet to choose. */
export function RouteChoice({ party, finishedWith }: RouteChoiceProps) {
  const advice = adviseRoute(party, finishedWith);
  if (!advice) return null;
  const { best, other, isClear, reasons, against } = advice;
  return (
    <section className={styles.route}>
      <h2>Go for {goalOf(best)}</h2>
      <div>
        <p>
          Take the way through {startOf(best)}.{' '}
          {best.isHard ? describeHard(party) : `${capitalised(goalOf(other))} is the harder way.`}
          {!isClear && ' There isn’t much between them.'}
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
        This is our own rule of thumb, based on your cats’ abilities, health and classes. It doesn’t look at your map.
      </p>
    </section>
  );
}
