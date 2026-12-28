import { useMemo } from 'react';
import type { RoomSummary } from '../../core/house/roomStats';
import type { Cat } from '../../core/model/cat';
import type { RoomId } from '../../core/model/rooms';
import type { PlannedRoom, RoomPlan } from '../../core/planning/rooms/planRooms';
import { chooseUses, type RoomChoice } from '../../core/planning/rooms/setup';
import { useRoomSummaries } from '../../state/breedingRoom';
import { useSaveStore } from '../../state/saveStore';
import { useSettingsStore } from '../../state/settingsStore';

/** A room as it is now, or as it would be with the plan. */
export interface RoomView {
  id: RoomId;
  choice: RoomChoice;
  /** How many cats are in it now, and with the plan. */
  now: number;
  then: number;
  /** Cats that the plan brings here, or takes away from here if it shows the room as it is now. */
  moving: readonly Cat[];
  staying: readonly Cat[];
  comfort: number;
  stimulation: number;
  /** Null for a room as it is now, and for one that the plan leaves alone. */
  planned: PlannedRoom | null;
}

function byName(x: Cat, y: Cat): number {
  return x.name.localeCompare(y.name);
}

type CatsByKey = ReadonlyMap<number, Cat>;

function findTenants(id: RoomId, planned: PlannedRoom | null, catsByKey: CatsByKey): Cat[] {
  const cats = planned
    ? planned.cats.flatMap((key) => catsByKey.get(key) ?? [])
    : [...catsByKey.values()].filter(({ status, room }) => status === 'house' && room === id);
  return cats.sort(byName);
}

const NO_CATS: CatsByKey = new Map();

/** Every unlocked room, as it is now or with the plan. */
export function useRoomViews(plan: RoomPlan | null, showsPlan: boolean): ReadonlyMap<RoomId, RoomView> {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const summaries = useRoomSummaries();
  const setup = useSettingsStore((state) => state.roomSetup);
  return useMemo(() => {
    const movers = new Set(plan?.moves.map(([key]) => key));
    const toView = ({ stats, cats: now }: RoomSummary, id: RoomId, choice: RoomChoice): RoomView => {
      const future = plan?.rooms.find((room) => room.id === id);
      const planned = showsPlan && future ? future : null;
      const tenants = findTenants(id, planned, catsByKey);
      return {
        id,
        choice,
        now,
        then: future ? future.cats.length : now,
        moving: tenants.filter(({ key }) => movers.has(key)),
        staying: tenants.filter(({ key }) => !movers.has(key)),
        comfort: (planned ?? stats).comfort,
        stimulation: (planned ?? stats).stimulation,
        planned,
      };
    };
    const summaryOf = new Map(summaries.map((summary) => [summary.room, summary]));
    return new Map(
      [...chooseUses(summaries, setup)].map(([id, choice]) => [
        id,
        toView(summaryOf.get(id) as RoomSummary, id, choice),
      ]),
    );
  }, [catsByKey, summaries, setup, plan, showsPlan]);
}
