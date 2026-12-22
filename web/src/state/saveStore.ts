import { create } from 'zustand';
import type { Cat } from '../core/model/cat';
import type { Save } from '../core/model/save';

export interface OpenSave {
  save: Save;
  catsByKey: ReadonlyMap<number, Cat>;
  fileName: string;
  /** When the game wrote the file, in milliseconds. */
  savedAt: number;
}

/** `live` follows the game. `still` is an upload, or the save remembered from the last visit. */
export type Connection = 'live' | 'still';

interface SaveState {
  /** True until we know whether there is a remembered save to show. */
  isStarting: boolean;
  open: OpenSave | null;
  connection: Connection;
  /** Paths of the saves in the connected folder, most recently played first. */
  available: readonly string[];
  chosenPath: string | null;
  problem: string | null;
}

export const useSaveStore = create<SaveState>(() => ({
  isStarting: true,
  open: null,
  connection: 'still',
  available: [],
  chosenPath: null,
  problem: null,
}));
