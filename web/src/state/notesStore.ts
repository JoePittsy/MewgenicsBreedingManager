import { create } from 'zustand';
import {
  type CatNote,
  EMPTY_NOTE,
  loadNotes,
  type Mark,
  mergeNotes,
  type Notes,
  storeNotes,
  withNote,
} from '../storage/notes';

interface NotesState {
  campaignId: string | null;
  notes: Notes;
}

export const useNotesStore = create<NotesState>(() => ({ campaignId: null, notes: {} }));

const { getState, setState } = useNotesStore;

export async function openNotes(campaignId: string): Promise<void> {
  setState({ campaignId, notes: await loadNotes(campaignId) });
}

function change(notes: Notes): void {
  const { campaignId } = getState();
  if (campaignId === null) return;
  setState({ notes });
  void storeNotes(campaignId, notes);
}

/** Adds an item to one of the lists in every cat's note, or removes it if they all have it already. */
function toggleForAll<K extends keyof CatNote>(catIds: readonly string[], list: K, item: CatNote[K][number]): void {
  let { notes } = getState();
  const has = (note: CatNote) => (note[list] as readonly unknown[]).includes(item);
  const doAllHaveIt = catIds.every((id) => has(notes[id] ?? EMPTY_NOTE));
  for (const id of catIds) {
    const note = notes[id] ?? EMPTY_NOTE;
    const others = note[list].filter((other) => other !== item);
    notes = withNote(notes, id, { ...note, [list]: doAllHaveIt ? others : [...others, item] });
  }
  change(notes);
}

export function toggleMark(catIds: readonly string[], mark: Mark): void {
  toggleForAll(catIds, 'marks', mark);
}

export function toggleCatTag(catIds: readonly string[], tagId: string): void {
  toggleForAll(catIds, 'tags', tagId);
}

/** Takes a deleted tag off every cat in this playthrough. */
export function removeTagFromCats(tagId: string): void {
  const { notes } = getState();
  const tagged = Object.keys(notes).filter((id) => notes[id]?.tags.includes(tagId));
  toggleCatTag(tagged, tagId);
}

export function addNotes(extra: Notes): void {
  change(mergeNotes(getState().notes, extra));
}
