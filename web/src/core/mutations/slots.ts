/** A body part that can carry a mutation. */
export interface MutationSlot {
  /** Position of the part's id in the cat's appearance table. */
  tableIndex: number;
  /** Parts in the same group with the same id are one mutation. */
  group: string;
  /** Section of `names.json` that names this part's mutations. */
  nameSection: string;
  /** Section of the game's own mutation data. */
  gameSection: string;
  label: string;
  /** Label used when a mutation covers the whole group. */
  groupLabel: string;
}

function slot(tableIndex: number, group: string, label: string, groupLabel = label): MutationSlot {
  return { tableIndex, group, nameSection: group, gameSection: group, label, groupLabel };
}

/** Arms use the leg artwork and data, but count as their own group. */
function arm(tableIndex: number, label: string): MutationSlot {
  return { ...slot(tableIndex, 'arms', label, 'Arm'), nameSection: 'legs', gameSection: 'legs' };
}

export const MUTATION_SLOTS: readonly MutationSlot[] = [
  { ...slot(0, 'fur', 'Fur'), gameSection: 'texture' },
  slot(3, 'body', 'Body'),
  slot(8, 'head', 'Head'),
  slot(13, 'tail', 'Tail'),
  slot(18, 'legs', 'Left Leg', 'Leg'),
  slot(23, 'legs', 'Right Leg', 'Leg'),
  arm(28, 'Left Arm'),
  arm(33, 'Right Arm'),
  slot(38, 'eyes', 'Left Eye', 'Eye'),
  slot(43, 'eyes', 'Right Eye', 'Eye'),
  slot(48, 'eyebrows', 'Left Eyebrow', 'Eyebrow'),
  slot(53, 'eyebrows', 'Right Eyebrow', 'Eyebrow'),
  slot(58, 'ears', 'Left Ear', 'Ear'),
  slot(63, 'ears', 'Right Ear', 'Ear'),
  slot(68, 'mouth', 'Mouth'),
];
