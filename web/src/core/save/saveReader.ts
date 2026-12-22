import { CatCache } from '../cat/catCache';
import type { CatRecord } from '../model/cat';
import { type GameData, NO_GAME_DATA } from '../model/gameData';
import type { FurnitureItem, Save, UnreadableCat } from '../model/save';
import { SqliteDatabase } from '../sqlite/database';
import type { SqlValue } from '../sqlite/record';
import { readFurniture } from './furniture';
import { readAdventurers, readHouse } from './locations';
import { readPedigree } from './pedigree';
import { placeCats } from './placeCats';
import { findUnlockedRooms } from './unlockedRooms';

function asBlock(value: SqlValue | undefined): Uint8Array | undefined {
  return value instanceof Uint8Array ? value : undefined;
}

function readAllFurniture(database: SqliteDatabase): FurnitureItem[] {
  const furniture: FurnitureItem[] = [];
  database.forEachRow('furniture', (key, [, data]) => furniture.push(readFurniture(key, data as Uint8Array)));
  return furniture;
}

/** Reads save files. Keep one reader per playthrough, so that repeated reads stay fast. */
export class SaveReader {
  readonly #cats: CatCache;

  constructor(gameData: GameData = NO_GAME_DATA) {
    this.#cats = new CatCache(gameData);
  }

  read(bytes: Uint8Array): Save {
    const database = new SqliteDatabase(bytes);
    const files = database.readMap('files');
    const today = Number(database.readMap('properties').get('current_day') ?? 0);
    const { records, unreadable } = this.#readCats(database);
    const [first] = records;
    if (!first) throw new Error('This save has no readable cats');

    const furniture = readAllFurniture(database);
    const house = readHouse(asBlock(files.get('house_state')));
    const adventurers = readAdventurers(asBlock(files.get('adventure_state')));
    const pedigree = readPedigree(asBlock(files.get('pedigree')));
    const roomsInUse = new Set([...house.values(), ...furniture.map((item) => item.room)]);
    return {
      // Cats stay in the save forever, so the first one identifies the playthrough.
      campaignId: first.id,
      day: today,
      cats: placeCats(records, { today, house, adventurers, pedigree }),
      unreadable,
      furniture,
      unlockedRooms: findUnlockedRooms(asBlock(files.get('house_unlocks')), roomsInUse),
    };
  }

  #readCats(database: SqliteDatabase): { records: CatRecord[]; unreadable: UnreadableCat[] } {
    const records: CatRecord[] = [];
    const unreadable: UnreadableCat[] = [];
    database.forEachRow('cats', (key, [, data]) => {
      try {
        records.push(this.#cats.decode(key, data as Uint8Array));
      } catch (error) {
        unreadable.push({ key, reason: error instanceof Error ? error.message : String(error) });
      }
    });
    return { records, unreadable };
  }
}
