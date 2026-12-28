import type { Save } from '../core/model/save';
import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import { applyChanges, byKey, type SaveChanges } from './changes';
import { linkWorker } from './link';
import type { CatRoom, SaveJobs } from './protocol';

const ask = linkWorker<SaveJobs>(() => new Worker(new URL('./saveWorker.ts', import.meta.url), { type: 'module' }));
/** The cats the worker sent last. Its next reply builds on these. */
let received = byKey([]);

function takeIn(changes: SaveChanges): Save {
  const save = applyChanges(changes, received);
  received = byKey(save.cats);
  return save;
}

/** Reads a save in the background. Hands the bytes over, so the caller can no longer use them. */
export async function readSave(bytes: Uint8Array<ArrayBuffer>): Promise<Save> {
  return takeIn(await ask('read', bytes, [bytes.buffer]));
}

/** Gives the save that was read last, with these cats in other rooms. */
export async function moveCats(moves: readonly CatRoom[]): Promise<Save> {
  return takeIn(await ask('moveCats', moves));
}

/** Works out where the cats of the save that was read last should sleep. */
export function planRooms(wishes: PlanWishes): Promise<RoomPlan> {
  return ask('planRooms', wishes);
}

/** Works out how to breed cats that are 7 in every stat, from the save that was read last. */
export function planSevens(wishes: SevensWishes): Promise<SevensPlan> {
  return ask('planSevens', wishes);
}
