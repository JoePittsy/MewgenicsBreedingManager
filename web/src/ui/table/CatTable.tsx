import { type MouseEvent, useRef } from 'react';
import { isPossiblePair } from '../../core/genetics/compatibility';
import { useFocusedCat } from '../../state/selectedCats';
import { clickCat } from '../../state/selectionActions';
import { useViewStore } from '../../state/viewStore';
import { CatRow } from './CatRow';
import styles from './CatTable.module.css';
import type { Column } from './column';
import type { Row, RowContext } from './row';
import { ROW_HEIGHT } from './sizes';
import { TableHeader } from './TableHeader';
import { useTableKeys } from './useTableKeys';
import { useVirtualRows } from './useVirtualRows';

interface CatTableProps {
  rows: readonly Row[];
  columns: readonly Column[];
  context: RowContext;
  /** Whether to grey out cats that cannot breed with the selected one. */
  showsPartners: boolean;
}

/** Stands in for rows that are scrolled out of view, so the scrollbar stays the right size. */
function Spacer({ rows }: { rows: number }) {
  return rows > 0 && <tr aria-hidden style={{ height: rows * ROW_HEIGHT }} />;
}

export function CatTable({ rows, columns, context, showsPartners }: CatTableProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const selected = useViewStore((state) => state.selected);
  const focused = useFocusedCat();
  const { first, end } = useVirtualRows(scroller, rows.length, ROW_HEIGHT);
  const onKeyDown = useTableKeys(scroller, rows);
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const key = (event.target as HTMLElement).closest('tr')?.dataset.key;
    if (key) clickCat(Number(key), rows.map((row) => row.cat.key), event);
  };
  const isDimmed = ({ cat }: Row) =>
    showsPartners && focused !== null && cat !== focused && !isPossiblePair(focused, cat);
  return (
    <div ref={scroller} className={styles.scroller} role="region" aria-label="Cats" tabIndex={0} onKeyDown={onKeyDown}>
      <table
        className={styles.table}
        style={{ width: columns.reduce((sum, column) => sum + column.width, 0) }}
        aria-rowcount={rows.length + 1}
      >
        <colgroup>
          {columns.map((column) => (
            <col key={column.id} style={{ width: column.width }} />
          ))}
        </colgroup>
        <TableHeader columns={columns} />
        <tbody onClick={onClick}>
          <Spacer rows={first} />
          {rows.slice(first, end).map((row, i) => (
            <CatRow
              key={row.cat.key}
              row={row}
              index={first + i}
              columns={columns}
              context={context}
              isSelected={selected.has(row.cat.key)}
              isDimmed={isDimmed(row)}
            />
          ))}
          <Spacer rows={rows.length - end} />
        </tbody>
      </table>
      {rows.length === 0 && <p className={styles.empty}>No cats match. Try another filter or clear the search.</p>}
    </div>
  );
}
