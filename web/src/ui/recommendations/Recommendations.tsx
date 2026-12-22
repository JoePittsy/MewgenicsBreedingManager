import { useMemo, useState } from 'react';
import { type SortRule, sortBy } from '../../core/cats/sorting';
import { ACTIONS } from '../../core/recommendations/recommend';
import { useNotesStore } from '../../state/notesStore';
import { useRecommendations } from '../../state/recommendations';
import { showInRoster, useViewStore } from '../../state/viewStore';
import { EMPTY_NOTE } from '../../storage/notes';
import { LimitsButton } from '../dialogs/LimitsDialog';
import { Button } from '../shared/Button';
import page from '../shared/Page.module.css';
import { Segments } from '../shared/Segments';
import { CatGrid } from '../table/CatGrid';
import { useRowContext } from '../table/useRows';
import toolbar from '../toolbar/Toolbar.module.css';
import { recommendationColumns } from './columns';
import styles from './Recommendations.module.css';
import { SECTION_TEXT } from './sectionText';

/** The cats that the chosen action is for. Best stats first, unless the player sorts them. */
function useItems(sort: readonly SortRule[]) {
  const action = useViewStore((state) => state.action);
  const recommended = useRecommendations()[action];
  const notes = useNotesStore((state) => state.notes);
  const chosen = useRowContext();
  // Cats are judged by their stats at birth, whatever the main list shows.
  const context = useMemo(() => ({ ...chosen, showTotalStats: false, smallRows: false }), [chosen]);
  const columns = useMemo(() => recommendationColumns(action), [action]);
  const items = useMemo(() => {
    const byId = new Map(columns.map((column) => [column.id, column]));
    const rows = recommended.map((item) => ({ ...item, note: notes[item.cat.id] ?? EMPTY_NOTE }));
    return sortBy(rows, sort, (row, id) => byId.get(id)?.sortValue(row, context) ?? null);
  }, [recommended, notes, sort, columns, context]);
  return { items, columns, context };
}

function ActionPicker() {
  const action = useViewStore((state) => state.action);
  const groups = useRecommendations();
  const options = ACTIONS.map((id) => ({
    id,
    name: (
      <>
        {SECTION_TEXT[id].title} <span className={styles.count}>{groups[id].length}</span>
      </>
    ),
  }));
  return (
    <Segments
      label="What to do"
      options={options}
      value={action}
      onChange={(next) => useViewStore.setState({ action: next })}
    />
  );
}

/** Sorts every cat in the house into keep, adventure, donate or no action. */
export function Recommendations() {
  const action = useViewStore((state) => state.action);
  const [sort, setSort] = useState<readonly SortRule[]>([]);
  const { items, columns, context } = useItems(sort);
  const { hint, empty } = SECTION_TEXT[action];
  return (
    <>
      <div className={toolbar.toolbar}>
        <ActionPicker />
        <LimitsButton />
        <Button disabled={items.length === 0} onClick={() => showInRoster(items.map(({ cat }) => cat.key))}>
          Select all in the cat list
        </Button>
      </div>
      <p className={styles.hint}>{hint}</p>
      <div className={page.framed}>
        <CatGrid
          label="Recommended"
          items={items}
          columns={columns}
          context={context}
          sort={sort}
          onSort={setSort}
          emptyText={empty}
        />
      </div>
    </>
  );
}
