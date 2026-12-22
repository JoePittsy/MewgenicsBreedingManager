import { useMemo } from 'react';
import { roomName } from '../../core/cats/labels';
import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { useSaveStore } from '../../state/saveStore';
import tables from '../shared/Table.module.css';
import { CatNames } from '../shared/CatNames';

interface Trip {
  from: string;
  to: string;
  cats: number[];
}

function useTrips({ moves }: RoomPlan): readonly Trip[] {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  return useMemo(() => {
    const trips = new Map<string, Trip>();
    for (const [key, to] of moves) {
      const from = catsByKey?.get(key)?.room;
      if (from === undefined || from === to) continue;
      const trip = trips.get(`${from} ${to}`) ?? { from: roomName(from), to: roomName(to), cats: [] };
      trip.cats.push(key);
      trips.set(`${from} ${to}`, trip);
    }
    return [...trips.values()].sort((x, y) => x.from.localeCompare(y.from) || x.to.localeCompare(y.to));
  }, [moves, catsByKey]);
}

/** Who should go where. Cats that have been moved in the game drop off the list. */
export function MoveList({ plan }: { plan: RoomPlan }) {
  const trips = useTrips(plan);
  if (trips.length === 0) return <p data-tone="good">Every cat is where it should be.</p>;
  return (
    <table className={tables.table} aria-label="Moves">
      <thead>
        <tr>
          {['From', 'To', 'Cats'].map((heading) => (
            <th key={heading}>{heading}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {trips.map(({ from, to, cats }) => (
          <tr key={`${from} ${to}`}>
            <td>{from}</td>
            <td>{to}</td>
            <td>
              <CatNames cats={cats} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
