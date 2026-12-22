import type { RoomId } from '../core/model/rooms';
import { readAll, writeEntry } from './database';

export interface Tag {
  id: string;
  name: string;
  /** `#rrggbb`. */
  color: string;
}

/** Choices that apply to every playthrough. */
export interface Settings {
  tags: readonly Tag[];
  hiddenColumns: readonly string[];
  /** Show stats as they are now instead of at birth. */
  showTotalStats: boolean;
  /** Room to work out kittens for, or null for the one with the most stimulation. */
  breedingRoom: RoomId | null;
  /** Playthroughs whose desktop app notes were already offered. */
  desktopNotesSeen: readonly string[];
}

export const DEFAULT_SETTINGS: Settings = {
  tags: [],
  hiddenColumns: ['generation', 'parents', 'className'],
  showTotalStats: false,
  breedingRoom: null,
  desktopNotesSeen: [],
};

export async function loadSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readAll('settings')) };
}

export function storeSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  return writeEntry('settings', key, value);
}
