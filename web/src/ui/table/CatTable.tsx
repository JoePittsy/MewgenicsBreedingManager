import { isGoodMatch } from '../../core/breeding/match';
import type { Cat } from '../../core/model/cat';
import { useFocusedCat } from '../../state/selectedCats';
import { useViewStore } from '../../state/viewStore';
import { CatGrid } from './CatGrid';
import type { Column } from './column';
import type { Row, RowContext } from './row';

interface CatTableProps {
  rows: readonly Row[];
  columns: readonly Column[];
  context: RowContext;
  /** Whether to grey out cats that are no match for the selected one. */
  showsPartners: boolean;
  rowHeight: number;
}

/** The main list of cats. */
export function CatTable({ rows, columns, context, showsPartners, rowHeight }: CatTableProps) {
  const sort = useViewStore((state) => state.sort);
  const focused = useFocusedCat();
  const isDimmed = (cat: Cat) => showsPartners && focused !== null && cat !== focused && !isGoodMatch(focused, cat);
  return (
    <CatGrid
      label="Cats"
      items={rows}
      columns={columns}
      context={context}
      sort={sort}
      onSort={(rules) => useViewStore.setState({ sort: rules })}
      isDimmed={isDimmed}
      rowHeight={rowHeight}
      emptyText="No cats match. Try another filter or clear the search."
    />
  );
}
