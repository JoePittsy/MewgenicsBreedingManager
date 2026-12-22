import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import type { SaveChanges } from './changes';

/** What the page can ask for, and what it gets back. */
export interface Jobs {
  read: { input: Uint8Array<ArrayBuffer>; result: SaveChanges };
  /** The plans are for the save that was read last. */
  planRooms: { input: PlanWishes; result: RoomPlan };
  planSevens: { input: SevensWishes; result: SevensPlan };
}

export type JobName = keyof Jobs;

export type Request = { [K in JobName]: { id: number; job: K; input: Jobs[K]['input'] } }[JobName];

export type Reply = { id: number; result: Jobs[JobName]['result'] } | { id: number; error: string };
