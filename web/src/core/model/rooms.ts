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

/** The house as the game draws it, from the top floor down and from left to right. */
export const FLOORS: readonly (readonly RoomId[])[] = [
  ['Attic'],
  ['Floor2_Small', 'Floor2_Large'],
  ['Floor1_Large', 'Floor1_Small'],
];

export function isRoomId(value: string): value is RoomId {
  return Object.hasOwn(ROOM_NAMES, value);
}
