import { create } from 'zustand';
import { toggled } from '../core/toggled';
import { EMPTY_NOTE, loadNotes, type Mark, mergeNotes, type Notes, storeNotes, withNote } from '../storage/notes';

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

export function toggleMark(catId: string, mark: Mark): void {
  const { notes } = getState();
  const note = notes[catId] ?? EMPTY_NOTE;
  change(withNote(notes, catId, { ...note, marks: toggled(note.marks, mark) }));
}

export function toggleCatTag(catId: string, tagId: string): void {
  const { notes } = getState();
  const note = notes[catId] ?? EMPTY_NOTE;
  change(withNote(notes, catId, { ...note, tags: toggled(note.tags, tagId) }));
}

/** Takes a deleted tag off every cat in this playthrough. */
export function removeTagFromCats(tagId: string): void {
  let { notes } = getState();
  for (const [catId, note] of Object.entries(notes)) {
    if (note.tags.includes(tagId)) notes = withNote(notes, catId, { ...note, tags: toggled(note.tags, tagId) });
  }
  change(notes);
}

export function addNotes(extra: Notes): void {
  change(mergeNotes(getState().notes, extra));
}
