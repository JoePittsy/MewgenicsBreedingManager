import type { PartyCondition } from '../../core/adventure/condition';
import { adviseRoute, type RouteReason } from '../../core/adventure/routes';
import { areaName } from '../../core/gameData/areas';
import type { Adventure } from '../../core/model/adventure';
import type { RouteInfo } from '../../core/model/gameData';
import { counted, listNames, percent } from '../shared/format';
import styles from './Adventure.module.css';
import type { Mark } from './Marks';
import { classOf, unfinished } from './names';
import { ReasonList } from './ReasonList';

/** The last area of a route is the one people know it by. */
const goalOf = ({ areas }: RouteInfo) => areaName(areas.at(-1) ?? '');
const startOf = ({ areas }: RouteInfo) => areaName(areas[0] ?? '');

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
      return `${risk} with ${counted(members.length, 'cat', 'cats')}`;
    case 'hard':
      return best.isHard ? 'Harder path' : 'Easier path';
    case 'new':
      return favours ? unfinished(favours.id) : 'Both unfinished';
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

interface RouteChoiceProps {
  party: PartyCondition;
  finishedWith: Adventure['finishedWith'];
  /** For a party that is better off at home. */
  isFallback: boolean;
}

/** Which way suits the party, for a player who has yet to choose. */
export function RouteChoice({ party, finishedWith, isFallback }: RouteChoiceProps) {
  const advice = adviseRoute(party, finishedWith);
  if (!advice) return null;
  const { best, isClear, reasons } = advice;
  return (
    <section className={styles.route}>
      <h2>
        {isFallback ? 'Or go for' : 'Go for'} {goalOf(best)}
      </h2>
      <p className={styles.via}>
        Via {startOf(best)}
        {!isClear && ', but it’s close'}
      </p>
      <ReasonList
        reasons={reasons.map((reason) => ({
          mark: markOf(reason, best),
          size: reason.size,
          title: titleOf(reason, best, party),
          detail: detailOf(reason),
        }))}
      />
    </section>
  );
}
