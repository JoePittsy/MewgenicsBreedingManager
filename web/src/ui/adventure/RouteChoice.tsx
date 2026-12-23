import type { PartyCondition } from '../../core/adventure/condition';
import { adviseRoute, type RouteReason } from '../../core/adventure/routes';
import { areaName } from '../../core/gameData/areas';
import { className } from '../../core/gameData/classes';
import type { Adventure } from '../../core/model/adventure';
import type { Cat } from '../../core/model/cat';
import type { RouteInfo } from '../../core/model/gameData';
import { listNames, percent } from '../shared/format';
import styles from './Adventure.module.css';
import { type Mark, Marks } from './Marks';

/** The last area of a route is the one people know it by. */
const goalOf = ({ areas }: RouteInfo) => areaName(areas.at(-1) ?? '');
const startOf = ({ areas }: RouteInfo) => areaName(areas[0] ?? '');
const classOf = ({ className: id }: Cat) => (id ? className(id) : 'no class');

/** What the party has, and never what waits for it. */
const STRENGTHS = {
  holy: 'holy abilities',
  area: 'area damage',
  lingering: 'poison, bleed and burn',
  ground: 'tile changes',
};

function titleOf({ kind, favours }: RouteReason, best: RouteInfo, { health, members }: PartyCondition): string {
  const risk = best.isHard ? 'Riskier' : 'Safer';
  switch (kind) {
    case 'hurt':
      return `${risk} at ${percent(health)} health`;
    case 'small':
      return `${risk} with ${members.length} ${members.length === 1 ? 'cat' : 'cats'}`;
    case 'hard':
      return best.isHard ? 'Harder path' : 'Easier path';
    case 'new':
      return favours ? `${goalOf(favours).replace('the ', '')} unfinished` : 'Both unfinished';
    default:
      return `${favours === best ? 'Better' : 'Worse'} for ${STRENGTHS[kind]}`;
  }
}

function markOf({ favours }: RouteReason, best: RouteInfo): Mark {
  if (!favours) return 'tie';
  return favours === best ? 'plus' : 'minus';
}

/** The classes or the cats that a reason is down to, if any. */
const detailOf = ({ kind, cats }: RouteReason) => listNames(cats.map((cat) => (kind === 'new' ? classOf(cat) : cat.name)));

function Reason({ reason, best, party }: { reason: RouteReason; best: RouteInfo; party: PartyCondition }) {
  return (
    <li>
      <Marks mark={markOf(reason, best)} count={reason.size} />
      <span>
        <b>{titleOf(reason, best, party)}</b> {detailOf(reason)}
      </span>
    </li>
  );
}

/** Explains why there is no advice, for a player who has already chosen. */
export function RouteTaken({ route }: { route: RouteInfo }) {
  return (
    <section className={styles.route}>
      <h2>On to {goalOf(route)}</h2>
      <p className={styles.via}>Path already picked in the Alley</p>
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
  const { best, isClear, reasons } = advice;
  return (
    <section className={styles.route}>
      <h2>Go for {goalOf(best)}</h2>
      <p className={styles.via}>
        Via {startOf(best)}
        {!isClear && ', but it’s close'}
      </p>
      <ul className={styles.reasons}>
        {reasons.map((reason) => (
          <Reason key={`${reason.kind} ${reason.favours?.id}`} reason={reason} best={best} party={party} />
        ))}
      </ul>
    </section>
  );
}
