import { useMemo } from 'react';
import { type CatFilter, matchesFilter } from '../core/cats/filters';
import { listRooms } from '../core/cats/labels';
import { matchesSearch, toSearchWords } from '../core/cats/search';
import type { Cat } from '../core/model/cat';
import { useGrader } from './grader';
import { useNotesStore } from './notesStore';
import { useSaveStore } from './saveStore';
import { useViewStore } from './viewStore';

const NO_CATS: readonly Cat[] = [];

export function useCats(): readonly Cat[] {
  return useSaveStore((state) => state.open?.save.cats ?? NO_CATS);
}

/** The cats that pass the sidebar's filters and the search box, in save order. */
export function useVisibleCats(): readonly Cat[] {
  const cats = useCats();
  const grader = useGrader();
  const notes = useNotesStore((state) => state.notes);
  const { filter, tagId, pinnedOnly, search } = useViewStore();
  return useMemo(() => {
    const words = toSearchWords(search);
    return cats.filter((cat) => {
      const note = notes[cat.id];
      if (pinnedOnly && !note?.marks.includes('pinned')) return false;
      if (tagId !== null && !note?.tags.includes(tagId)) return false;
      return matchesFilter(cat, filter, grader) && matchesSearch(cat, words);
    });
  }, [cats, grader, notes, filter, tagId, pinnedOnly, search]);
}

/** Rooms that have cats in them, top floor first. */
export function useRooms(): readonly string[] {
  const cats = useCats();
  return useMemo(() => listRooms(cats), [cats]);
}

/** How many cats each filter would show. */
export function useFilterCounts(filters: readonly CatFilter[]): ReadonlyMap<CatFilter, number> {
  const cats = useCats();
  const grader = useGrader();
  return useMemo(
    () => new Map(filters.map((filter) => [filter, cats.filter((cat) => matchesFilter(cat, filter, grader)).length])),
    [cats, grader, filters],
  );
}
