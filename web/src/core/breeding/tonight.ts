import { roomName } from '../cats/labels';
import { canBreedAt } from '../genetics/attraction';
import type { RoomSummary } from '../house/roomStats';
import type { Cat } from '../model/cat';

/** Why a cat can't have kittens tonight, whoever it is with. */
function whyUnable({ name, status, room, isKitten }: Cat): string | null {
  if (status !== 'house') return status === 'gone' ? `${name} is gone` : `${name} is on an adventure`;
  if (isKitten) return `${name} is still a kitten`;
  return room === '' ? `${name} has no room` : null;
}

/** Why two cats can't have kittens tonight where they live now, or null when they can. */
export function whyNotTonight(a: Cat, b: Cat, rooms: readonly RoomSummary[]): string | null {
  const unable = whyUnable(a) ?? whyUnable(b);
  if (unable !== null) return unable;
  if (a.room !== b.room) return `${a.name} is in ${roomName(a.room)}, ${b.name} in ${roomName(b.room)}`;
  const home = rooms.find(({ room }) => room === a.room);
  if (!home || canBreedAt(home.stats.comfort)) return null;
  return `${roomName(a.room)} is too ${canBreedAt(home.stats.comfort + home.crowding) ? 'crowded' : 'uncomfortable'}`;
}
