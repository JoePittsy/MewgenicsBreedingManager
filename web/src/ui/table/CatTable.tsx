import { useRef } from 'react';
import { useViewStore } from '../../state/viewStore';
import { CatRow } from './CatRow';
import styles from './CatTable.module.css';
import { ROW_HEIGHT } from './sizes';
import { TableHeader } from './TableHeader';
import { useRowContext, useRows, useShownColumns } from './useRows';
import { useTableKeys } from './useTableKeys';
import { useVirtualRows } from './useVirtualRows';

/** Stands in for rows that are scrolled out of view, so the scrollbar stays the right size. */
function Spacer({ rows }: { rows: number }) {
  return rows > 0 && <tr aria-hidden style={{ height: rows * ROW_HEIGHT }} />;
}

export function CatTable() {
  const scroller = useRef<HTMLDivElement>(null);
  const context = useRowContext();
  const rows = useRows(context);
  const columns = useShownColumns();
  const selectedKey = useViewStore((state) => state.selectedKey);
  const { first, end } = useVirtualRows(scroller, rows.length, ROW_HEIGHT);
  const onKeyDown = useTableKeys(scroller, rows, selectedKey);
  const width = columns.reduce((sum, column) => sum + column.width, 0);
  return (
    <div ref={scroller} className={styles.scroller} role="region" aria-label="Cats" tabIndex={0} onKeyDown={onKeyDown}>
      <table className={styles.table} style={{ minWidth: width }} aria-rowcount={rows.length + 1}>
        <colgroup>
          {columns.map((column) => (
            <col key={column.id} style={{ width: column.width }} />
          ))}
        </colgroup>
        <TableHeader columns={columns} />
        <tbody>
          <Spacer rows={first} />
          {rows.slice(first, end).map((row, i) => (
            <CatRow
              key={row.cat.key}
              row={row}
              index={first + i}
              columns={columns}
              context={context}
              isSelected={row.cat.key === selectedKey}
            />
          ))}
          <Spacer rows={rows.length - end} />
        </tbody>
      </table>
      {rows.length === 0 && <p className={styles.empty}>No cats match. Try another filter or clear the search.</p>}
    </div>
  );
}
