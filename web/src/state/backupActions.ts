import { readBackup, writeBackup } from '../storage/backup';
import { loadNotes, mergeNotes, storeNotes } from '../storage/notes';
import { download } from './download';
import { openNotes, useNotesStore } from './notesStore';
import { addProfiles } from './scoringProfiles';
import { changeSetting, saveTags, useSettingsStore } from './settingsStore';

export async function downloadBackup(): Promise<void> {
  const { tags, profiles, goals, roomSetup } = useSettingsStore.getState();
  const text = await writeBackup({ tags, profiles, goals, roomSetup });
  download(`mewgenics-backup-${new Date().toISOString().slice(0, 10)}.json`, text, 'application/json');
}

/** Adds everything in the file to what is already here. Nothing is removed. */
export async function restoreBackup(file: File): Promise<void> {
  const { notes, tags, profiles, goals, roomSetup } = readBackup(await file.text());
  saveTags(tags);
  addProfiles(profiles);
  if (goals) changeSetting('goals', goals);
  if (roomSetup) changeSetting('roomSetup', roomSetup);
  for (const [campaignId, extra] of Object.entries(notes)) {
    await storeNotes(campaignId, mergeNotes(await loadNotes(campaignId), extra));
  }
  const { campaignId } = useNotesStore.getState();
  if (campaignId !== null) await openNotes(campaignId);
}
