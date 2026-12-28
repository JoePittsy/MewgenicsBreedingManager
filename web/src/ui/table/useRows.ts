import { useMemo } from 'react';
import { findAvailableClasses } from '../../core/adventure/classFit';
import { sortBy } from '../../core/cats/sorting';
import type { Cat } from '../../core/model/cat';
import { useKnownTags } from '../../state/knownTags';
import { useNotesStore } from '../../state/notesStore';
import { useSaveStore } from '../../state/saveStore';
import { useScoreTotals } from '../../state/scores';
import { useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import { useCats, useVisibleCats } from '../../state/visibleCats';
import { EMPTY_NOTE } from '../../storage/notes';
import type { Column } from './column';
import { NAME_COLUMN, NAME_PARTS, ROOM_COLUMN, SCORE_COLUMN, STAT_COLUMNS, TOTAL_COLUMN } from './columns';
import type { Row, RowContext } from './row';
import { TRAIT_COLUMNS } from './traitColumns';

const NO_CATS: ReadonlyMap<number, Cat> = new Map();

/** Everything the list can be sorted by. */
export const SORT_COLUMNS: readonly Column[] = [
  TOTAL_COLUMN,
  SCORE_COLUMN,
  NAME_COLUMN,
  ...NAME_PARTS,
  ...STAT_COLUMNS,
  ROOM_COLUMN,
  ...TRAIT_COLUMNS,
];
const COLUMNS_BY_ID = new Map(SORT_COLUMNS.map((column) => [column.id, column]));

export function useIsForAdventure(): boolean {
  return useViewStore((state) => state.group === 'canAdventure');
}

/** Whether the list is ranked by score, or shows the scores anyway. */
export function useShowsScores(): boolean {
  const isSorted = useViewStore(({ sort }) => sort[0]?.column === SCORE_COLUMN.id);
  const isChosen = useSettingsStore(({ columns }) => columns.includes(SCORE_COLUMN.id));
  return isSorted || isChosen;
}

export function useRowContext(): RowContext {
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const cats = useCats();
  const tags = useKnownTags();
  // Fights are fought with a cat's stats as they are now, whatever they were at birth.
  const isForAdventure = useIsForAdventure();
  const showTotalStats = useSettingsStore((state) => state.showTotalStats) || isForAdventure;
  const smallRows = useSettingsStore((state) => state.smallRows);
  const scores = useScoreTotals(useShowsScores());
  return useMemo(
    () => ({
      today,
      catsByKey,
      scores,
      showTotalStats,
      smallRows,
      classes: findAvailableClasses(cats),
      tags: new Map(tags.map((tag) => [tag.id, tag])),
    }),
    [today, catsByKey, scores, showTotalStats, smallRows, cats, tags],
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

/** The columns the player chose, and the one the list is sorted by. Cats that can adventure always show their class. */
export function useShownColumns(): readonly Column[] {
  const isForAdventure = useIsForAdventure();
  const chosen = useSettingsStore((state) => state.columns);
  const sortedBy = useViewStore((state) => state.sort[0]?.column);
  return useMemo(() => {
    const isShown = ({ id }: Column) => id === sortedBy || chosen.includes(id) || (isForAdventure && id === 'className');
    return [NAME_COLUMN, ...STAT_COLUMNS, TOTAL_COLUMN, ...[SCORE_COLUMN, ROOM_COLUMN, ...TRAIT_COLUMNS].filter(isShown)];
  }, [isForAdventure, chosen, sortedBy]);
}
