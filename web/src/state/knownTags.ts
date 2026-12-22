import { useMemo } from 'react';
import { useNotesStore } from './notesStore';
import { useSettingsStore } from './settingsStore';
import type { Tag } from '../storage/settings';

const UNNAMED_COLOR = '#777777';

/**
 * Every tag in use. Tags brought over from the desktop app come without their names until its
 * settings file is added, so those are shown with a stand-in name rather than hidden.
 */
export function useKnownTags(): readonly Tag[] {
  const tags = useSettingsStore((state) => state.tags);
  const notes = useNotesStore((state) => state.notes);
  return useMemo(() => {
    const named = new Set(tags.map((tag) => tag.id));
    const used = new Set(Object.values(notes).flatMap((note) => note.tags));
    const unnamed = [...used].filter((id) => !named.has(id));
    return [...tags, ...unnamed.map((id, i) => ({ id, name: `Unnamed tag ${i + 1}`, color: UNNAMED_COLOR }))];
  }, [tags, notes]);
}
