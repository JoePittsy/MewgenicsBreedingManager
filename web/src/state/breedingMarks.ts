import { useMemo } from 'react';
import type { Cat } from '../core/model/cat';
import type { BreedingMarks } from '../core/recommendations/keepers';
import type { Mark } from '../storage/notes';
import { useNotesStore } from './notesStore';

/** The player's marks on which cats should and should not breed. */
export function useBreedingMarks(): BreedingMarks {
  const notes = useNotesStore((state) => state.notes);
  return useMemo(() => {
    const isMarked = (mark: Mark) => (cat: Cat) => notes[cat.id]?.marks.includes(mark) ?? false;
    return { isMustBreed: isMarked('mustBreed'), isBlocked: isMarked('blocked') };
  }, [notes]);
}
