import type { ByteReader } from '../binary/byteReader';
import { MUTATIONS } from '../gameData/mutations';
import type { Mutation } from '../model/cat';
import type { MutationInfo } from '../model/gameData';
import { MUTATION_SLOTS, type MutationSlot } from './slots';

const NONE = 0xffff_ffff;
/** Not every part has an entry for this in the game's data, but a missing part is always a birth defect. */
const MISSING_PART = 0xffff_fffe;
const UNDESCRIBED_DEFECT: MutationInfo = { name: '', effect: '', stats: null, isDefect: true };

interface Finding {
  slot: MutationSlot;
  id: number;
  info: MutationInfo;
  slots: string[];
}

export function describeMutation({ slot, id, info, slots }: Finding): Mutation {
  const { effect, stats, isDefect } = info;
  // The game only ever calls a defect by its body part.
  const name = isDefect ? `${slot.groupLabel} Birth Defect` : info.name || `${slot.groupLabel} ${id}`;
  return { group: slot.group, id, name, effect, stats, slots, isDefect };
}

/**
 * Finds the mutations in the appearance table at the reader's position, merging matching left and
 * right parts. Does not move the reader.
 */
export function readMutations({ view, position }: ByteReader): Mutation[] {
  const findings: Finding[] = [];
  for (const slot of MUTATION_SLOTS) {
    const id = view.getUint32(position + slot.tableIndex * 4, true);
    if (id === 0 || id === NONE) continue;

    const twin = findings.find((found) => found.id === id && found.slot.group === slot.group);
    if (twin) {
      twin.slots.push(slot.label);
      continue;
    }
    // An id that is not listed is just the cat's ordinary body part.
    const info = MUTATIONS[slot.list][id] ?? (id === MISSING_PART ? UNDESCRIBED_DEFECT : undefined);
    if (info) findings.push({ slot, id, info, slots: [slot.label] });
  }
  return findings.map(describeMutation);
}
