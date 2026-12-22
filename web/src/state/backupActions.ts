import { readBackup, writeBackup } from '../storage/backup';
import { loadNotes, mergeNotes, storeNotes } from '../storage/notes';
import { openNotes, useNotesStore } from './notesStore';
import { saveTags, useSettingsStore } from './settingsStore';

export async function downloadBackup(): Promise<void> {
  const text = await writeBackup(useSettingsStore.getState().tags);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `mewgenics-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Adds everything in the file to what is already here. Nothing is removed. */
export async function restoreBackup(file: File): Promise<void> {
  const { notes, tags } = readBackup(await file.text());
  saveTags(tags);
  for (const [campaignId, extra] of Object.entries(notes)) {
    await storeNotes(campaignId, mergeNotes(await loadNotes(campaignId), extra));
  }
  const { campaignId } = useNotesStore.getState();
  if (campaignId !== null) await openNotes(campaignId);
}
