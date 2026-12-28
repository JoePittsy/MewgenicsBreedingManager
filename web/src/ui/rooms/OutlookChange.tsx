import type { Outlook, RoomPlan } from '../../core/planning/rooms/planRooms';
import { averaged } from '../shared/format';
import styles from './OutlookChange.module.css';

const PARTS: readonly { part: keyof Outlook; name: string; hint: string; isGood: boolean }[] = [
  { part: 'wanted', name: 'Good kittens a night', hint: 'From pairs that fit your limits', isGood: true },
  { part: 'unwanted', name: 'Other kittens', hint: 'Too risky, low stats or marked don\'t breed', isGood: false },
  { part: 'fights', name: 'Fights', hint: 'More comfort, fewer fights', isGood: false },
];

/** Smaller differences are down to chance. */
const LEAST_CHANGE = 0.1;
function toneOf(change: number, isGood: boolean) {
  if (Math.abs(change) < LEAST_CHANGE) return undefined;
  return change > 0 === isGood ? 'good' : 'bad';
}

/** What an average night brings with the cats where they are, and with the plan. */
export function OutlookChange({ plan: { now, planned } }: { plan: RoomPlan }) {
  const parts = PARTS.filter(({ part, isGood }) => isGood || Math.max(now[part], planned[part]) >= LEAST_CHANGE);
  return (
    <dl className={styles.outlook}>
      {parts.map(({ part, name, hint, isGood }) => (
        <div key={part} title={hint}>
          <dt>{name}</dt>
          <dd>{averaged(now[part])}</dd>
          <svg viewBox="0 0 18 10" role="img" aria-label="then">
            <path d="M1 5h14M11 1l4 4-4 4" />
          </svg>
          <dd data-tone={toneOf(planned[part] - now[part], isGood)}>{averaged(planned[part])}</dd>
        </div>
      ))}
    </dl>
  );
}
