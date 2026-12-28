import { readEntry, writeEntry } from './database';

/** Marks a player can put on a cat. */
export const MARKS = ['pinned', 'mustBreed', 'blocked'] as const;
export type Mark = (typeof MARKS)[number];

/** What the player has noted about one cat. */
export interface CatNote {
  marks: readonly Mark[];
  /** Ids of the player's own tags. */
  tags: readonly string[];
}

/** Notes for one playthrough, by permanent cat id. Cats without notes are left out. */
export type Notes = Readonly<Record<string, CatNote>>;

export const EMPTY_NOTE: CatNote = { marks: [], tags: [] };

export async function loadNotes(campaignId: string): Promise<Notes> {
  return (await readEntry<Notes>('notes', campaignId)) ?? {};
}

export function storeNotes(campaignId: string, notes: Notes): Promise<void> {
  return writeEntry('notes', campaignId, notes);
}

/** Replaces one cat's note, dropping it when nothing is left to remember. */
export function withNote(notes: Notes, catId: string, note: CatNote): Notes {
  const { [catId]: _previous, ...others } = notes;
  return note.marks.length + note.tags.length === 0 ? others : { ...others, [catId]: note };
}

/** Adds `extra` to `notes` without losing anything already there. */
export function mergeNotes(notes: Notes, extra: Notes): Notes {
  const merged: Record<string, CatNote> = { ...notes };
  for (const [catId, { marks, tags }] of Object.entries(extra)) {
    const known = merged[catId] ?? EMPTY_NOTE;
    merged[catId] = {
      marks: [...new Set([...known.marks, ...marks])],
      tags: [...new Set([...known.tags, ...tags])],
    };
  }
  return merged;
}
