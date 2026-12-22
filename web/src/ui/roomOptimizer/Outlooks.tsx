import type { Outlook, RoomPlan } from '../../core/planning/rooms/planRooms';
import tables from '../shared/Table.module.css';

const ROWS: readonly { part: keyof Outlook; name: string; hint: string; isGood: boolean }[] = [
  { part: 'wanted', name: 'Kittens you want', hint: 'From pairs that fit your limits', isGood: true },
  { part: 'unwanted', name: 'Other kittens', hint: 'Too risky, from low stats, or from cats that should not breed', isGood: false },
  { part: 'fights', name: 'Fights', hint: 'Cats fight less in comfortable rooms', isGood: false },
];

/** Smaller differences are down to chance. */
const LEAST_CHANGE = 0.1;

function toneOf(change: number, isGood: boolean) {
  if (Math.abs(change) < LEAST_CHANGE) return undefined;
  return change > 0 === isGood ? 'good' : 'bad';
}

/** What to expect tonight, with the cats where they are and with the plan. */
export function Outlooks({ plan: { now, planned } }: { plan: RoomPlan }) {
  return (
    <table className={tables.table}>
      <thead>
        <tr>
          {['On average each night', 'Now', 'With this plan', ''].map((heading) => (
            <th key={heading}>{heading}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map(({ part, name, hint, isGood }) => (
          <tr key={part}>
            <td>{name}</td>
            <td>{now[part].toFixed(1)}</td>
            <td data-tone={toneOf(planned[part] - now[part], isGood)}>{planned[part].toFixed(1)}</td>
            <td data-tone="quiet">{hint}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
