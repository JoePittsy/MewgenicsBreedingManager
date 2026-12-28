import type { Cat, CatStatus, Gender } from '../model/cat';
import { isRoomId, ROOM_NAMES } from '../model/rooms';
import { displayName } from './displayName';

export const GENDER_LETTERS: Record<Gender, string> = { male: 'M', female: 'F', unknown: '?' };
export const GENDER_NAMES: Record<Gender, string> = { male: 'Male', female: 'Female', unknown: 'Either sex' };
export const STATUS_NAMES: Record<CatStatus, string> = { house: 'House', adventure: 'Away', gone: 'Gone' };

/** Cats can also be in places that are not rooms, such as the box they wait in before an adventure. */
export function roomName(room: string): string {
  return isRoomId(room) ? ROOM_NAMES[room] : displayName(room);
}

/** Where a cat is: its room, or that it is away or gone. */
export function placeOf({ status, room }: Cat): string {
  return status === 'house' ? roomName(room) : STATUS_NAMES[status];
}

/** Every room in use, top floor first. Anything that is not a room goes last. */
export function listRooms(cats: readonly Cat[]): string[] {
  const order = Object.keys(ROOM_NAMES);
  const position = (room: string) => (isRoomId(room) ? order.indexOf(room) : order.length);
  return [...new Set(cats.map((cat) => cat.room).filter(Boolean))].sort((a, b) => position(a) - position(b));
}
