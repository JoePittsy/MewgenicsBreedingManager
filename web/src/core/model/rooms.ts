/** House rooms by the id used in the save, with the name shown to players. Top floor first. */
export const ROOM_NAMES = {
  Attic: 'Attic',
  Floor2_Large: '2F Right',
  Floor2_Small: '2F Left',
  Floor1_Large: '1F Left',
  Floor1_Small: '1F Right',
} as const;

export type RoomId = keyof typeof ROOM_NAMES;

export const ROOM_IDS = Object.keys(ROOM_NAMES) as RoomId[];

export function isRoomId(value: string): value is RoomId {
  return Object.hasOwn(ROOM_NAMES, value);
}
