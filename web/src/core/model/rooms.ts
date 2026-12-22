/** House rooms by the id used in the save, with the name shown to players. */
export const ROOM_NAMES = {
  Floor1_Large: '1st floor left',
  Floor1_Small: '1st floor right',
  Floor2_Small: '2nd floor left',
  Floor2_Large: '2nd floor right',
  Attic: 'Attic',
} as const;

export type RoomId = keyof typeof ROOM_NAMES;

export const ROOM_IDS = Object.keys(ROOM_NAMES) as RoomId[];

export function isRoomId(value: string): value is RoomId {
  return Object.hasOwn(ROOM_NAMES, value);
}
