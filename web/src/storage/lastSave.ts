import { readEntry, writeEntry } from './database';

const KEY = 'latest';

/** The save that was open last, kept so that the next visit starts with the player's cats. */
export interface LastSave {
  fileName: string;
  /** When the game wrote the file, in milliseconds. */
  savedAt: number;
  bytes: Uint8Array<ArrayBuffer>;
}

export function loadLastSave(): Promise<LastSave | undefined> {
  return readEntry<LastSave>('lastSave', KEY);
}

export function storeLastSave(save: LastSave): Promise<void> {
  return writeEntry('lastSave', KEY, save);
}
