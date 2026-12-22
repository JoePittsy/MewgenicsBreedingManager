import type { Cat } from '../../core/model/cat';

export interface LoveNote {
  text: string;
  hint: string;
  /** Cats rarely breed with one that they don't love if they love another. */
  isTaken: boolean;
}

/** How a cat feels about the one it is paired with, if it loves anyone at all. */
export function loveNote(cat: Cat, partner: Cat): LoveNote | null {
  if (cat.loverKey === null) return null;
  const isTaken = cat.loverKey !== partner.key;
  if (isTaken) return { text: 'Taken', hint: 'Loves another cat, so it rarely breeds with this one', isTaken };
  if (partner.loverKey === cat.key) return { text: 'In love', hint: 'They love each other', isTaken };
  return { text: 'Smitten', hint: 'Loves its partner, but is not loved back', isTaken };
}
