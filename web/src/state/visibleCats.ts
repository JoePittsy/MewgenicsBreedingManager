import { useMemo } from 'react';
import { type GroupId, GROUPS, isInGroup } from '../core/cats/filters';
import { listRooms } from '../core/cats/labels';
import { matchesSearch, toSearchWords } from '../core/cats/search';
import type { Cat } from '../core/model/cat';
import { useGrader } from './grader';
import { useNotesStore } from './notesStore';
import { useSaveStore } from './saveStore';
import { type CatNote, EMPTY_NOTE, type Mark } from '../storage/notes';
import { type MarkFilter, useViewStore } from './viewStore';

const NO_CATS: readonly Cat[] = [];

export function useCats(): readonly Cat[] {
  return useSaveStore((state) => state.open?.save.cats ?? NO_CATS);
}

function isMarked({ marks, tags }: CatNote, marked: MarkFilter): boolean {
  return marked.startsWith('tag:') ? tags.includes(marked.slice('tag:'.length)) : marks.includes(marked as Mark);
}

/** The cats that pass the filters and the search box, in save order. */
export function useVisibleCats(): readonly Cat[] {
  const cats = useCats();
  const grader = useGrader();
  const notes = useNotesStore((state) => state.notes);
  const { group, room, marked, search } = useViewStore();
  return useMemo(() => {
    const words = toSearchWords(search);
    return cats.filter((cat) => {
      if (room !== null && cat.room !== room) return false;
      if (marked !== null && !isMarked(notes[cat.id] ?? EMPTY_NOTE, marked)) return false;
      return isInGroup(cat, group, grader) && matchesSearch(cat, words);
    });
  }, [cats, grader, notes, group, room, marked, search]);
}

/** Rooms that have cats in them, top floor first. */
export function useRooms(): readonly string[] {
  const cats = useCats();
  return useMemo(() => listRooms(cats), [cats]);
}

/** How many cats each group has. */
export function useGroupCounts(): Readonly<Record<GroupId, number>> {
  const cats = useCats();
  const grader = useGrader();
  return useMemo(() => {
    const sizes = GROUPS.map((group) => [group, cats.filter((cat) => isInGroup(cat, group, grader)).length]);
    return Object.fromEntries(sizes) as Record<GroupId, number>;
  }, [cats, grader]);
}
