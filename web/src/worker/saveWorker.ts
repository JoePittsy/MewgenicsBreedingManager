import { SaveReader } from '../core/save/saveReader';
import { byKey, findChanges } from './changes';
import type { ReadReply, ReadRequest } from './protocol';

/** Reads saves away from the page, so that it never stutters. */
const reader = new SaveReader();
let sent = byKey([]);

function read({ id, bytes }: ReadRequest): ReadReply {
  try {
    const save = reader.read(bytes);
    const changes = findChanges(save, sent);
    sent = byKey(save.cats);
    return { id, changes };
  } catch (error) {
    return { id, error: error instanceof Error ? error.message : String(error) };
  }
}

self.onmessage = ({ data }: MessageEvent<ReadRequest>) => self.postMessage(read(data));
