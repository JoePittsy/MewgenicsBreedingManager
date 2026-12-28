import { create } from 'zustand';
import { findFiles } from '../live/folderSource';
import { DESKTOP_FILE_ENDINGS, readDesktopNotes } from '../storage/desktopNotes';
import { mergeNotes, type Notes } from '../storage/notes';
import { addNotes, useNotesStore } from './notesStore';
import { useSaveStore } from './saveStore';
import { changeSetting, useSettingsStore } from './settingsStore';

interface Offer {
  campaignId: string;
  notes: Notes;
}

/** Notes found beside the open save that the player could bring over from the desktop app. */
export const useDesktopOffer = create<{ offer: Offer | null }>(() => ({ offer: null }));

async function readFilesBeside(folder: FileSystemDirectoryEntry, saveName: string): Promise<Map<string, string>> {
  const found = await findFiles(folder, DESKTOP_FILE_ENDINGS);
  const texts = new Map<string, string>();
  for (const { file } of found) {
    const ending = DESKTOP_FILE_ENDINGS.find((candidate) => file.name === saveName + candidate);
    if (ending) texts.set(ending, await file.text());
  }
  return texts;
}

function hasSomethingNew(notes: Notes): boolean {
  const known = useNotesStore.getState().notes;
  const size = (all: Notes) => Object.values(all).reduce((sum, { marks, tags }) => sum + marks.length + tags.length, 0);
  return size(mergeNotes(known, notes)) > size(known);
}

let stopWaiting = () => {};

/** Looks for desktop notes once per playthrough, as soon as its save has been read. */
export function offerDesktopNotes(folder: FileSystemDirectoryEntry | null): void {
  stopWaiting();
  useDesktopOffer.setState({ offer: null });
  if (!folder) return;
  stopWaiting = useSaveStore.subscribe(({ open }, previous) => {
    if (!open || open === previous.open) return;
    stopWaiting();
    const { campaignId } = open.save;
    if (useSettingsStore.getState().desktopNotesSeen.includes(campaignId)) return;
    void readFilesBeside(folder, open.fileName).then((files) => {
      const notes = readDesktopNotes(files);
      if (hasSomethingNew(notes)) useDesktopOffer.setState({ offer: { campaignId, notes } });
    });
  });
}

export function answerDesktopOffer(accept: boolean): void {
  const { offer } = useDesktopOffer.getState();
  if (!offer) return;
  if (accept && offer.campaignId === useNotesStore.getState().campaignId) addNotes(offer.notes);
  changeSetting('desktopNotesSeen', [...useSettingsStore.getState().desktopNotesSeen, offer.campaignId]);
  useDesktopOffer.setState({ offer: null });
}
