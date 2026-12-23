import { ByteReader } from '../binary/byteReader';
import { readItems } from '../cat/items';
import { AREAS, isGoal } from '../gameData/areas';
import type { Adventure, PartyMember } from '../model/adventure';
import type { SqlValue } from '../sqlite/record';
import { readClassesFinished } from './classProgress';

const LONGEST_TEAM_NAME = 80;
const LARGEST_PARTY = 20;
const MAP_FILE_NAME = 32;

type Block = Uint8Array | undefined;
type Values = ReadonlyMap<string, SqlValue>;

function blockIn(files: Values, name: string): Block {
  const value = files.get(name);
  return value instanceof Uint8Array ? value : undefined;
}

function readKeys(reader: ByteReader): number[] {
  const count = reader.size();
  if (count > (reader.length - reader.position) / 8) return [];
  return Array.from({ length: count }, () => reader.size());
}

/** Reads the keys of the cats that are out on an adventure. */
export function readPartyKeys(files: Values): number[] {
  const state = blockIn(files, 'adventure_state');
  if (!state || state.length < 12) return [];
  const reader = new ByteReader(state);
  reader.skip(4); // Version.
  return readKeys(reader);
}

/** What the party's data ends with: its name, then the cats that set out. */
function readTeam(state: Uint8Array): { teamName: string; startedWith: number[] } {
  const reader = new ByteReader(state);
  for (let count = 1; count <= LARGEST_PARTY; count++) {
    const start = reader.length - 8 * (count + 1);
    if (start < 0) break;
    reader.position = start;
    if (reader.size() !== count) continue;
    reader.position = start;
    return { startedWith: readKeys(reader), teamName: readTeamName(reader, start) };
  }
  return { startedWith: [], teamName: '' };
}

/** Only the end of the name has a known position, so each possible length is tried. */
function readTeamName(reader: ByteReader, end: number): string {
  for (let length = 1; length <= LONGEST_TEAM_NAME && end - 2 * length >= 8; length++) {
    reader.position = end - 2 * length - 8;
    if (reader.size() !== length) continue;
    reader.position -= 8;
    return reader.utf16String();
  }
  return '';
}

/** Finds which area the party is in. The rest of the map shows what is ahead, so it is left unread. */
function readArea(map: Block): string {
  if (!map || map.length < MAP_FILE_NAME + 8) return '';
  const reader = new ByteReader(map);
  reader.position = MAP_FILE_NAME;
  return /^(\w+)\.gon$/.exec(reader.string() ?? '')?.[1] ?? '';
}

function readBackpack(backpack: Block): readonly string[] {
  if (!backpack || backpack.length < 4) return [];
  const reader = new ByteReader(backpack);
  return readItems(reader, reader.u32());
}

/** Reads the adventure in progress, or null when everyone is at home. */
export function readAdventure(files: Values, properties: Values, party: readonly PartyMember[]): Adventure | null {
  const amount = (name: string) => Number(properties.get(name) ?? 0);
  const state = blockIn(files, 'adventure_state');
  const keys = readPartyKeys(files);
  if (!state || keys.length === 0) return null;
  const { teamName, startedWith } = readTeam(state);
  return {
    teamName,
    area: readArea(blockIn(files, 'chapter_map')),
    party,
    lost: startedWith.filter((key) => !keys.includes(key)),
    coins: amount('adventure_coins'),
    food: amount('adventure_food'),
    furnitureBoxes: amount('adventure_furniture_boxes'),
    backpack: readBackpack(blockIn(files, 'inventory_backpack')),
    unlocked: AREAS.filter(({ flag }) => flag && amount(flag) > 0).map(({ id }) => id),
    hasHardPaths: amount('mapflag_HardPathUnlocked') > 0,
    finishedWith: readClassesFinished(blockIn(files, 'npc_progress'), AREAS.filter(isGoal).map(({ id }) => id)),
  };
}
