import { memo } from 'react';
import styles from './CatTable.module.css';
import type { Column } from './column';
import type { Row, RowContext } from './row';

interface CatRowProps {
  row: Row;
  index: number;
  columns: readonly Column[];
  context: RowContext;
  isSelected: boolean;
  /** Greyed out, because this cat cannot breed with the selected one. */
  isDimmed: boolean;
}

/** Columns at least this wide hold long text that may be cut off, so they get a tooltip. */
const TOOLTIP_WIDTH = 120;

function Cell({ column, row, context }: Pick<CatRowProps, 'row' | 'context'> & { column: Column }) {
  const className = column.isCentred ? styles.centred : undefined;
  if (column.render) return <td className={className}>{column.render(row, context)}</td>;
  const text = column.text?.(row, context) ?? column.sortValue(row, context) ?? '';
  const title = column.width >= TOOLTIP_WIDTH ? String(text) : undefined;
  return (
    <td className={className} data-tone={column.tone?.(row, context)} title={title}>
      {text}
    </td>
  );
}

function CatRowView({ row, index, columns, context, isSelected, isDimmed }: CatRowProps) {
  return (
    <tr
      className={styles.row}
      aria-rowindex={index + 2}
      aria-selected={isSelected}
      data-key={row.cat.key}
      data-dimmed={isDimmed || undefined}
      data-striped={index % 2 === 1 || undefined}
    >
      {columns.map((column) => (
        <Cell key={column.id} column={column} row={row} context={context} />
      ))}
    </tr>
  );
}

/** A row object is rebuilt whenever the list is, so what is inside it decides whether to redraw. */
function isSameRow(before: CatRowProps, after: CatRowProps): boolean {
  const { row: oldRow, ...oldRest } = before;
  const { row: newRow, ...newRest } = after;
  const isSameCat = oldRow.cat === newRow.cat && oldRow.note === newRow.note;
  return isSameCat && (Object.keys(oldRest) as (keyof typeof oldRest)[]).every((prop) => oldRest[prop] === newRest[prop]);
}

export const CatRow = memo(CatRowView, isSameRow);
