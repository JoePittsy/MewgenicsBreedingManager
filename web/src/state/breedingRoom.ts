import type { Conditions } from '../core/breeding/pair';
import { bestNursery, pairConditions, type RoomSummary, summariseRooms } from '../core/house/roomStats';
import { memoizeLast } from '../core/memoizeLast';
import type { Save } from '../core/model/save';
import { useSaveStore } from './saveStore';
import { useSettingsStore } from './settingsStore';

const NO_ROOMS: readonly RoomSummary[] = [];
const NO_ROOM: Conditions = { stimulation: 0, comfort: 0 };

const summarise = memoizeLast((save: Save) => summariseRooms(save));

const findConditions = memoizeLast((rooms: readonly RoomSummary[], chosen: string | null) => {
  const room = rooms.find(({ room }) => room === chosen) ?? bestNursery(rooms);
  return room ? pairConditions(room) : NO_ROOM;
});

/** Stats of each unlocked room. */
export function useRoomSummaries(): readonly RoomSummary[] {
  const save = useSaveStore((state) => state.open?.save);
  return save ? summarise(save) : NO_ROOMS;
}

/** What the room that kittens are worked out for gives a pair. Players can choose the room. */
export function useBreedingConditions(): Conditions {
  const rooms = useRoomSummaries();
  const chosen = useSettingsStore((state) => state.breedingRoom);
  return findConditions(rooms, chosen);
}
