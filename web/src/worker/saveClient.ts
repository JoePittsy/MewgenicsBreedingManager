import type { Save } from '../core/model/save';
import { applyChanges, byKey } from './changes';
import type { ReadReply, ReadRequest } from './protocol';

interface Waiting {
  resolve(save: Save): void;
  reject(error: Error): void;
}

const waiting = new Map<number, Waiting>();
let worker: Worker | undefined;
/** The cats the worker sent last. Its next reply builds on these. */
let received = byKey([]);
let nextId = 0;

function startWorker(): Worker {
  const started = new Worker(new URL('./saveWorker.ts', import.meta.url), { type: 'module' });
  started.onmessage = ({ data }: MessageEvent<ReadReply>) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if ('error' in data) return request?.reject(new Error(data.error));
    const save = applyChanges(data.changes, received);
    received = byKey(save.cats);
    request?.resolve(save);
  };
  started.onerror = () => {
    for (const { reject } of waiting.values()) reject(new Error('The save reader stopped unexpectedly'));
    waiting.clear();
    worker = undefined; // The next read starts a new one.
  };
  return started;
}

/** Reads a save in the background. Hands the bytes over, so the caller can no longer use them. */
export function readSave(bytes: Uint8Array<ArrayBuffer>): Promise<Save> {
  worker ??= startWorker();
  const request: ReadRequest = { id: nextId++, bytes };
  const reply = new Promise<Save>((resolve, reject) => waiting.set(request.id, { resolve, reject }));
  worker.postMessage(request, [bytes.buffer]);
  return reply;
}
