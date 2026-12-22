import type { Save } from '../core/model/save';
import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import { applyChanges, byKey } from './changes';
import type { JobName, Jobs, Reply } from './protocol';

interface Waiting {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

const waiting = new Map<number, Waiting>();
let worker: Worker | undefined;
/** The cats the worker sent last. Its next reply builds on these. */
let received = byKey([]);
let nextId = 0;

function startWorker(): Worker {
  const started = new Worker(new URL('./saveWorker.ts', import.meta.url), { type: 'module' });
  started.onmessage = ({ data }: MessageEvent<Reply>) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if ('error' in data) request?.reject(new Error(data.error));
    else request?.resolve(data.result);
  };
  started.onerror = () => {
    for (const { reject } of waiting.values()) reject(new Error('The save reader stopped unexpectedly'));
    waiting.clear();
    worker = undefined; // The next request starts a new one.
  };
  return started;
}

function ask<K extends JobName>(job: K, input: Jobs[K]['input'], transfer: Transferable[] = []) {
  worker ??= startWorker();
  const id = nextId++;
  const reply = new Promise<Jobs[K]['result']>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as Waiting['resolve'], reject });
  });
  worker.postMessage({ id, job, input }, transfer);
  return reply;
}

/** Reads a save in the background. Hands the bytes over, so the caller can no longer use them. */
export async function readSave(bytes: Uint8Array<ArrayBuffer>): Promise<Save> {
  const save = applyChanges(await ask('read', bytes, [bytes.buffer]), received);
  received = byKey(save.cats);
  return save;
}

/** Works out where the cats of the save that was read last should sleep. */
export function planRooms(wishes: PlanWishes): Promise<RoomPlan> {
  return ask('planRooms', wishes);
}

/** Works out how to breed cats that are 7 in every stat, from the save that was read last. */
export function planSevens(wishes: SevensWishes): Promise<SevensPlan> {
  return ask('planSevens', wishes);
}
