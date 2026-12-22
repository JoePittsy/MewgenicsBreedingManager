import { ROOM_IDS, type RoomId } from '../model/rooms';

/** House upgrades, as named in the save, that open each room. */
const UNLOCKED_BY: Record<RoomId, readonly string[]> = {
  Floor1_Large: ['Default', 'House3', 'MediumHouse', 'LargeHouse'],
  Floor1_Small: ['House3', 'MediumHouse_SmallRoom', 'LargeHouse'],
  Floor2_Small: ['LargeHouse_Floor2Small'],
  Floor2_Large: ['LargeHouse', 'LargeHouse_Floor2Large'],
  Attic: ['SmallHouse_Attic'],
};

const LATIN1 = new TextDecoder('latin1');

/** Lists the open rooms: those already in use, plus any unlocked but still empty. */
export function findUnlockedRooms(block: Uint8Array | undefined, roomsInUse: ReadonlySet<string>): RoomId[] {
  const upgrades = new Set(LATIN1.decode(block).match(/[A-Za-z]\w+/g));
  return ROOM_IDS.filter((room) => roomsInUse.has(room) || UNLOCKED_BY[room].some((name) => upgrades.has(name)));
}
