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

/**
 * `live` follows the game. `waiting` is for a paired PC that isn't playing. `still` is an upload, or the save remembered
 * from the last visit.
 */
export type Connection = 'live' | 'waiting' | 'still';

export interface SaveState {
  /** True until we know whether there is a remembered save to show. */
  isStarting: boolean;
  open: OpenSave | null;
  connection: Connection;
  /** Whether the save on screen comes from the paired PC. */
  isFromPc: boolean;
  /** Paths of the saves in the connected folder, most recently played first. */
  available: readonly string[];
  chosenPath: string | null;
  problem: string | null;
}

export const useSaveStore = create<SaveState>(() => ({
  isStarting: true,
  open: null,
  connection: 'still',
  isFromPc: false,
  available: [],
  chosenPath: null,
  problem: null,
}));

/** Whether the game itself is running on the paired PC, so that it can be asked to do things. */
export const useIsPlaying = (): boolean => useSaveStore((state) => state.isFromPc && state.connection === 'live');
