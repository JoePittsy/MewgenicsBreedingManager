import type { CatRecord } from '../model/cat';
import type { GameData } from '../model/gameData';
import { decodeCat } from './decodeCat';

function isSameBlock(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Remembers decoded cats between reads of the same playthrough. Most cats in a save are long gone
 * and never change, so a live update only has to decode the handful that did.
 */
export class CatCache {
  readonly #gameData: GameData;
  readonly #entries = new Map<number, { block: Uint8Array; record: CatRecord }>();

  constructor(gameData: GameData) {
    this.#gameData = gameData;
  }

  decode(key: number, block: Uint8Array): CatRecord {
    const entry = this.#entries.get(key);
    if (entry && isSameBlock(entry.block, block)) {
      entry.block = block; // Lets go of the previous file's memory.
      return entry.record;
    }
    const record = decodeCat(key, block, this.#gameData);
    this.#entries.set(key, { block, record });
    return record;
  }
}
