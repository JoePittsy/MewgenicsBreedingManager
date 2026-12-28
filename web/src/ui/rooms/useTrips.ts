import { useMemo } from 'react';
import { roomName } from '../../core/cats/labels';
import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { useSaveStore } from '../../state/saveStore';

/** Cats that go from the same room to the same room. */
export interface Trip {
  from: string;
  to: string;
  /** Keys of the cats, by name. */
  cats: readonly number[];
}

/** Who should go where, biggest groups first. Cats that were moved in the game drop off the list. */
export function useTrips(plan: RoomPlan | null): readonly Trip[] {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  return useMemo(() => {
    const trips = new Map<string, { from: string; to: string; cats: number[] }>();
    const nameOf = (key: number) => catsByKey?.get(key)?.name ?? '';
    for (const [key, to] of plan?.moves ?? []) {
      const from = catsByKey?.get(key)?.room;
      if (from === undefined || from === to) continue;
      const trip = trips.get(`${from} ${to}`) ?? { from: roomName(from), to: roomName(to), cats: [] };
      trip.cats.push(key);
      trips.set(`${from} ${to}`, trip);
    }
    for (const { cats } of trips.values()) cats.sort((x, y) => nameOf(x).localeCompare(nameOf(y)));
    return [...trips.values()].sort((x, y) => y.cats.length - x.cats.length || x.from.localeCompare(y.from));
  }, [plan, catsByKey]);
}
