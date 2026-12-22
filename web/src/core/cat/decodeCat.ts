import { ByteReader } from '../binary/byteReader';
import { decompressLz4Block } from '../binary/lz4';
import { readLook } from '../look/look';
import type { CatRecord } from '../model/cat';
import { readMutations } from '../mutations/readMutations';
import { readAbilities } from './abilities';
import { readBirthDays, readClassName, readDeathDay } from './lifecycle';
import { readPersonality } from './personality';
import { readStats } from './stats';

const PARENT_ID_BYTES = 16;
const BYTES_BEFORE_APPEARANCE = 68;
const APPEARANCE_BYTES = 72 * 4;
const BYTES_AFTER_APPEARANCE = 12;
const ABILITIES_WHEN_ADVENTURED = 4;

/** Reused for every cat, so decoding thousands of them does not allocate thousands of buffers. */
let scratch = new Uint8Array(4096);

/** Decompresses a cat into the shared buffer, which is only valid until the next call. */
function decompress(block: Uint8Array): ByteReader {
  const size = new DataView(block.buffer, block.byteOffset).getUint32(0, true);
  if (size > scratch.length) scratch = new Uint8Array(size * 2);
  decompressLz4Block(block.subarray(4), scratch);
  return new ByteReader(scratch.subarray(0, size));
}

/**
 * Decodes one row of the save's `cats` table.
 * The result depends only on the row itself, so an unchanged row never needs decoding twice.
 */
export function decodeCat(key: number, block: Uint8Array): CatRecord {
  const reader = decompress(block);
  reader.skip(4); // Breed.
  const id = reader.id();
  const name = reader.utf16String();
  reader.string(); // Name tag.

  const personality = readPersonality(reader, reader.position, key);
  reader.skip(PARENT_ID_BYTES);
  reader.string(); // Collar.
  reader.skip(BYTES_BEFORE_APPEARANCE);
  const mutations = readMutations(reader);
  const look = readLook(reader);
  reader.skip(APPEARANCE_BYTES + BYTES_AFTER_APPEARANCE);
  reader.string(); // Voice, which repeats the gender.
  reader.skip(8);

  const stats = readStats(reader, mutations);
  const abilities = readAbilities(reader);
  return {
    key,
    id,
    name,
    ...personality,
    look,
    baseStats: stats.base,
    totalStats: stats.total,
    hasAdventured: stats.hasGains && abilities.abilities.length >= ABILITIES_WHEN_ADVENTURED,
    ...abilities,
    mutations: mutations.filter((mutation) => !mutation.isDefect),
    defects: mutations.filter((mutation) => mutation.isDefect),
    birthDays: readBirthDays(reader),
    deathDay: readDeathDay(reader),
    className: readClassName(reader),
  };
}
