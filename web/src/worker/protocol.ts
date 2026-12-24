import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import type { SaveChanges } from './changes';

/** The key of a cat, and the room it is in now. */
export type CatRoom = readonly [cat: number, room: string];

/** What the page can ask about saves, and what it gets back. */
export interface SaveJobs {
  read: { input: Uint8Array<ArrayBuffer>; result: SaveChanges };
  /** Changes the save that was read last. */
  moveCats: { input: readonly CatRoom[]; result: SaveChanges };
  /** The plans are for the save that was read last. */
  planRooms: { input: PlanWishes; result: RoomPlan };
  planSevens: { input: SevensWishes; result: SevensPlan };
}
