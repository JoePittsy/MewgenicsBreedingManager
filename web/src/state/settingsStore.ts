import { create } from 'zustand';
import { toggled } from '../core/toggled';
import { DEFAULT_SETTINGS, loadSettings, type Settings, storeSetting, type Tag } from '../storage/settings';
import { removeTagFromCats } from './notesStore';

export const useSettingsStore = create<Settings>(() => DEFAULT_SETTINGS);

const { getState, setState } = useSettingsStore;

export async function openSettings(): Promise<void> {
  setState(await loadSettings());
}

export function changeSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  setState({ [key]: value } as Pick<Settings, K>);
  void storeSetting(key, value);
}

export function toggleColumn(column: string): void {
  changeSetting('hiddenColumns', toggled(getState().hiddenColumns, column));
}

/** Adds tags, or updates the ones that already exist. */
export function saveTags(changed: readonly Tag[]): void {
  const tags = new Map(getState().tags.map((tag) => [tag.id, tag]));
  for (const tag of changed) tags.set(tag.id, tag);
  changeSetting('tags', [...tags.values()]);
}

export function deleteTag(tagId: string): void {
  changeSetting('tags', getState().tags.filter((tag) => tag.id !== tagId));
  removeTagFromCats(tagId);
}
