import type { Adventure } from './adventure';
import type { Cat } from './cat';
import type { RoomId } from './rooms';

export interface FurnitureItem {
  key: number;
  name: string;
  /** Room id, or an empty string when the item is in storage. */
  room: string;
}

export interface UnreadableCat {
  key: number;
  reason: string;
}

/** Everything read from one save file. */
export interface Save {
  /** Permanent id of the playthrough, the same in every later save of it. */
  campaignId: string;
  day: number;
  cats: Cat[];
  unreadable: UnreadableCat[];
  furniture: FurnitureItem[];
  unlockedRooms: RoomId[];
  /** Null when nobody is out. */
  adventure: Adventure | null;
}
