import { useMemo } from 'react';
import { sortBy } from '../../core/cats/sorting';
import { useKnownTags } from '../../state/knownTags';
import { useNotesStore } from '../../state/notesStore';
import { useSaveStore } from '../../state/saveStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import { useVisibleCats } from '../../state/visibleCats';
import { EMPTY_NOTE } from '../../storage/notes';
import type { Cat } from '../../core/model/cat';
import { type Column, COLUMNS } from './columns';
import type { Row, RowContext } from './row';

const NO_CATS: ReadonlyMap<number, Cat> = new Map();
const COLUMNS_BY_ID = new Map(COLUMNS.map((column) => [column.id, column]));

export function useRowContext(): RowContext {
  const tags = useKnownTags();
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const showCurrentStats = useSettingsStore((state) => state.showCurrentStats);
  return useMemo(
    () => ({ today, tags: new Map(tags.map((tag) => [tag.id, tag])), catsByKey, showCurrentStats }),
    [today, tags, catsByKey, showCurrentStats],
  );
}

/** The rows to show, filtered and in order. */
export function useRows(context: RowContext): readonly Row[] {
  const cats = useVisibleCats();
  const notes = useNotesStore((state) => state.notes);
  const sort = useViewStore((state) => state.sort);
  return useMemo(() => {
    const rows = cats.map((cat): Row => ({ cat, note: notes[cat.id] ?? EMPTY_NOTE }));
    return sortBy(rows, sort, (row, column) => COLUMNS_BY_ID.get(column)?.sortValue(row, context) ?? null);
  }, [cats, notes, sort, context]);
}

export function useShownColumns(): readonly Column[] {
  const hidden = useSettingsStore((state) => state.hiddenColumns);
  return useMemo(() => COLUMNS.filter((column) => !hidden.includes(column.id)), [hidden]);
}
