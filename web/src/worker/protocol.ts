import type { SaveChanges } from './changes';

export interface ReadRequest {
  id: number;
  bytes: Uint8Array<ArrayBuffer>;
}

export type ReadReply = { id: number; changes: SaveChanges } | { id: number; error: string };
