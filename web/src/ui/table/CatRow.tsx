import { memo } from 'react';
import { selectCat } from '../../state/viewStore';
import styles from './CatTable.module.css';
import type { Column } from './columns';
import type { Row, RowContext } from './row';

interface CatRowProps {
  row: Row;
  index: number;
  columns: readonly Column[];
  context: RowContext;
  isSelected: boolean;
}

function Cell({ column, row, context }: Pick<CatRowProps, 'row' | 'context'> & { column: Column }) {
  if (column.render) return <td>{column.render(row, context)}</td>;
  const text = column.sortValue(row, context) ?? '';
  return <td title={column.width >= 100 ? String(text) : undefined}>{text}</td>;
}

export const CatRow = memo(function CatRow({ row, index, columns, context, isSelected }: CatRowProps) {
  return (
    <tr
      className={styles.row}
      aria-rowindex={index + 2}
      aria-selected={isSelected}
      onClick={() => selectCat(row.cat.key)}
    >
      {columns.map((column) => (
        <Cell key={column.id} column={column} row={row} context={context} />
      ))}
    </tr>
  );
}, isSameRow);

/** A row object is rebuilt whenever the list is, so what is inside it decides whether to redraw. */
function isSameRow(before: CatRowProps, after: CatRowProps): boolean {
  return (
    before.row.cat === after.row.cat &&
    before.row.note === after.row.note &&
    before.index === after.index &&
    before.columns === after.columns &&
    before.context === after.context &&
    before.isSelected === after.isSelected
  );
}
