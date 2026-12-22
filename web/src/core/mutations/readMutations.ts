import type { ByteReader } from '../binary/byteReader';
import type { Mutation } from '../model/cat';
import type { GameData, MutationInfo } from '../model/gameData';
import names from './names.json';
import { MUTATION_SLOTS, type MutationSlot } from './slots';

const NAMES: Record<string, Record<string, string>> = names;
const NONE = 0xffff_ffff;
const MISSING_PART = 0xffff_fffe;
const FIRST_DEFECT_ID = 700;
const LAST_DEFECT_ID = 706;

interface Finding {
  slot: MutationSlot;
  id: number;
  info: MutationInfo | undefined;
  slots: string[];
}

/** Without game data, the only clue to a birth defect is the range its id falls in. */
function isDefect(id: number, info: MutationInfo | undefined): boolean {
  if (id === MISSING_PART) return true;
  return info ? info.isDefect : id >= FIRST_DEFECT_ID && id <= LAST_DEFECT_ID;
}

function describe({ slot, id, info, slots }: Finding): Mutation {
  const defect = isDefect(id, info);
  const known = info?.name || NAMES[slot.nameSection]?.[id] || `${slot.groupLabel} Mutation`;
  return {
    group: slot.group,
    id,
    name: defect ? `${slot.groupLabel} Birth Defect` : known,
    effect: info?.effect ?? '',
    stats: info?.stats ?? null,
    slots,
    isDefect: defect,
  };
}

/**
 * Finds the mutations in the appearance table at the reader's position, merging matching left and
 * right parts. Does not move the reader.
 */
export function readMutations({ view, position }: ByteReader, gameData: GameData): Mutation[] {
  const findings: Finding[] = [];
  for (const slot of MUTATION_SLOTS) {
    const id = view.getUint32(position + slot.tableIndex * 4, true);
    if (id === 0 || id === NONE) continue;

    const twin = findings.find((found) => found.id === id && found.slot.group === slot.group);
    if (twin) {
      twin.slots.push(slot.label);
      continue;
    }
    const info = gameData.mutations[slot.gameSection]?.[id];
    // An id nobody knows is just the cat's ordinary body part.
    const isKnown = info !== undefined || id === MISSING_PART || NAMES[slot.nameSection]?.[id] !== undefined;
    if (isKnown) findings.push({ slot, id, info, slots: [slot.label] });
  }
  return findings.map(describe);
}
