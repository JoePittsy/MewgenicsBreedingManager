import { useMemo } from 'react';
import { findAvailableClasses } from '../../core/adventure/classFit';
import { sortBy } from '../../core/cats/sorting';
import type { Cat } from '../../core/model/cat';
import { useGameData } from '../../state/gameData';
import { useKnownTags } from '../../state/knownTags';
import { useNotesStore } from '../../state/notesStore';
import { useSaveStore } from '../../state/saveStore';
import { useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import { useCats, useVisibleCats } from '../../state/visibleCats';
import { EMPTY_NOTE } from '../../storage/notes';
import type { Column } from './column';
import { COLUMNS } from './columns';
import type { Row, RowContext } from './row';

const NO_CATS: ReadonlyMap<number, Cat> = new Map();
const COLUMNS_BY_ID = new Map(COLUMNS.map((column) => [column.id, column]));

export function useIsFightClub(): boolean {
  return useViewStore((state) => state.filter === 'fightClub');
}

export function useRowContext(): RowContext {
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const allClasses = useGameData((state) => state.classes);
  const cats = useCats();
  const tags = useKnownTags();
  // Fights are fought with a cat's stats as they are now, whatever they were at birth.
  const isFightClub = useIsFightClub();
  const showTotalStats = useSettingsStore((state) => state.showTotalStats) || isFightClub;
  return useMemo(
    () => ({
      today,
      catsByKey,
      showTotalStats,
      classes: findAvailableClasses(cats, allClasses),
      tags: new Map(tags.map((tag) => [tag.id, tag])),
    }),
    [today, catsByKey, showTotalStats, cats, allClasses, tags],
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

/** Fight Club has its own set of columns. Everywhere else, the player chooses. */
export function useShownColumns(): readonly Column[] {
  const isFightClub = useIsFightClub();
  const hidden = useSettingsStore((state) => state.hiddenColumns);
  return useMemo(
    () => COLUMNS.filter(({ id, use }) => (isFightClub ? use !== 'breeding' : !hidden.includes(id))),
    [isFightClub, hidden],
  );
}
