import { displayName } from '../../core/cats/displayNames';
import type { Cat } from '../../core/model/cat';
import { isRoomId, ROOM_NAMES } from '../../core/model/rooms';

/** Where a cat is, in words. */
export function placeName({ status, room }: Cat): string {
  if (status === 'adventure') return 'On an adventure';
  if (status === 'gone') return 'Gone';
  return isRoomId(room) ? ROOM_NAMES[room] : displayName(room);
}
