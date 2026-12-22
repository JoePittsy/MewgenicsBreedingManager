import type { ByteReader } from '../binary/byteReader';

const MARKER = Uint8Array.from('DefaultMove', (char) => char.charCodeAt(0));
const SEARCH_BYTES = 600;
const MAX_ENTRIES = 32;
const FIRST_PASSIVE = 10;
const IDENTIFIER = /^[A-Za-z_]\w*$/;
const EMPTY_SLOTS = new Set(['none', 'null', 'defaultmove', 'default_move']);

export interface AbilityList {
  abilities: string[];
  passives: string[];
  passiveTiers: number[];
  disorders: string[];
}

/** The ability list has no fixed position, so it is found by its first entry, `DefaultMove`. */
function findAbilityList(reader: ByteReader): number {
  const { bytes } = reader;
  const last = Math.min(reader.position + SEARCH_BYTES, bytes.length) - MARKER.length;
  for (let start = reader.position; start <= last; start++) {
    if (MARKER.every((byte, i) => bytes[start + i] === byte)) return start - 8; // Back over the length prefix.
  }
  throw new Error('Ability list not found');
}

function readIdentifier(reader: ByteReader): string | null {
  const start = reader.position;
  const text = reader.string();
  if (text !== null && IDENTIFIER.test(text)) return text;
  reader.position = start;
  return null;
}

function isUsed(name: string): boolean {
  return !EMPTY_SLOTS.has(name.toLowerCase());
}

/** Reads one trailing slot: a name, possibly empty, followed by its tier. */
function readSlot(reader: ByteReader): { name: string | null; tier: number } {
  const text = reader.string();
  const tier = reader.u32();
  return { name: text !== null && IDENTIFIER.test(text) && isUsed(text) ? text : null, tier };
}

export function readAbilities(reader: ByteReader): AbilityList {
  reader.position = findAbilityList(reader);
  const entries: string[] = [];
  for (let entry; entries.length < MAX_ENTRIES && (entry = readIdentifier(reader)) !== null; ) entries.push(entry);

  const abilities = entries.slice(1, 6).filter(isUsed);
  const passives = entries.slice(FIRST_PASSIVE).filter(isUsed);
  const passiveTiers = passives.map(() => 1);
  const firstTier = reader.u32();
  if (passives.length > 0) passiveTiers[0] = firstTier;

  const extra = readSlot(reader);
  if (extra.name !== null) {
    const known = passives.indexOf(extra.name);
    const index = known === -1 ? passives.push(extra.name) - 1 : known;
    passiveTiers[index] = extra.tier;
  }
  const disorders = [readSlot(reader).name, readSlot(reader).name].filter((name) => name !== null);
  return { abilities, passives, passiveTiers, disorders };
}
