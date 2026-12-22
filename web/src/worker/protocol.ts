import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import type { SaveChanges } from './changes';

/** What the page can ask about saves, and what it gets back. */
export interface SaveJobs {
  read: { input: Uint8Array<ArrayBuffer>; result: SaveChanges };
  /** The plans are for the save that was read last. */
  planRooms: { input: PlanWishes; result: RoomPlan };
  planSevens: { input: SevensWishes; result: SevensPlan };
}
