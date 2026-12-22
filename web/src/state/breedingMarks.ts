import { memoizeLast } from '../core/memoizeLast';
import type { Cat } from '../core/model/cat';
import type { BreedingMarks } from '../core/recommendations/keepers';
import type { Mark, Notes } from '../storage/notes';
import { useNotesStore } from './notesStore';

const readMarks = memoizeLast((notes: Notes): BreedingMarks => {
  const isMarked = (mark: Mark) => (cat: Cat) => notes[cat.id]?.marks.includes(mark) ?? false;
  return { isMustBreed: isMarked('mustBreed'), isBlocked: isMarked('blocked') };
});

/** The player's marks on which cats should and should not breed. */
export function useBreedingMarks(): BreedingMarks {
  return readMarks(useNotesStore((state) => state.notes));
}
