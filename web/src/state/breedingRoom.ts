import { useMemo } from 'react';
import type { Conditions } from '../core/breeding/pair';
import { bestNursery, pairConditions, type RoomSummary, summariseRooms } from '../core/house/roomStats';
import { useSaveStore } from './saveStore';
import { useSettingsStore } from './settingsStore';

/** Stats of each unlocked room. */
export function useRoomSummaries(): readonly RoomSummary[] {
  const save = useSaveStore((state) => state.open?.save);
  return useMemo(() => (save ? summariseRooms(save) : []), [save]);
}

const NO_ROOM: Conditions = { stimulation: 0, comfort: 0 };

/** What the room that kittens are worked out for gives a pair. Players can choose the room. */
export function useBreedingConditions(): Conditions {
  const rooms = useRoomSummaries();
  const chosen = useSettingsStore((state) => state.breedingRoom);
  return useMemo(() => {
    const room = rooms.find(({ room }) => room === chosen) ?? bestNursery(rooms);
    return room ? pairConditions(room) : NO_ROOM;
  }, [rooms, chosen]);
}
