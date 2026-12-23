import { CatCache } from '../cat/catCache';
import { decodePartyMember } from '../cat/decodeCat';
import type { PartyMember } from '../model/adventure';
import type { CatRecord } from '../model/cat';
import type { FurnitureItem, Save, UnreadableCat } from '../model/save';
import { SqliteDatabase } from '../sqlite/database';
import type { SqlValue } from '../sqlite/record';
import { readAdventure, readPartyKeys } from './adventure';
import { readFurniture } from './furniture';
import { readHouse } from './locations';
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

/** Reads save files. Reuse one reader, so that repeated reads of a playthrough stay fast. */
export class SaveReader {
  readonly #cats = new CatCache();

  read(bytes: Uint8Array): Save {
    const database = new SqliteDatabase(bytes);
    const files = database.readMap('files');
    const properties = database.readMap('properties');
    const adventurers = new Set(readPartyKeys(files));
    const { records, party, unreadable } = this.#readCats(database, adventurers);
    const [first] = records;
    if (!first) throw new Error('This save has no readable cats');

    const furniture = readAllFurniture(database);
    const house = readHouse(asBlock(files.get('house_state')));
    const parents = readPedigree(asBlock(files.get('pedigree')));
    const day = Number(properties.get('current_day') ?? 0);
    const roomsInUse = new Set([...house.values(), ...furniture.map((item) => item.room)]);
    return {
      // Cats stay in the save forever, so the first one identifies the playthrough.
      campaignId: first.id,
      day,
      cats: placeCats(records, { house, adventurers, parents, day }),
      unreadable,
      furniture,
      unlockedRooms: findUnlockedRooms(asBlock(files.get('house_unlocks')), roomsInUse),
      adventure: readAdventure(files, properties, party),
    };
  }

  #readCats(database: SqliteDatabase, adventurers: ReadonlySet<number>) {
    const records: CatRecord[] = [];
    const party: PartyMember[] = [];
    const unreadable: UnreadableCat[] = [];
    database.forEachRow('cats', (key, [, data]) => {
      try {
        records.push(this.#cats.decode(key, data as Uint8Array));
        if (adventurers.has(key)) party.push(decodePartyMember(key, data as Uint8Array));
      } catch (error) {
        unreadable.push({ key, reason: error instanceof Error ? error.message : String(error) });
      }
    });
    return { records, party, unreadable };
  }
}
