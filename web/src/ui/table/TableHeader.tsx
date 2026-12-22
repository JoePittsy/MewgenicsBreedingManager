import { withClickedColumn } from '../../core/cats/sorting';
import { useViewStore } from '../../state/viewStore';
import styles from './CatTable.module.css';
import type { Column } from './column';

function ColumnHeading({ column }: { column: Column }) {
  const { id, name, heading = name, isCentred, startDescending = false } = column;
  const first = useViewStore((state) => state.sort[0]);
  const direction = first?.column === id ? (first.descending ? 'descending' : 'ascending') : undefined;
  const sort = () =>
    useViewStore.setState((state) => ({ sort: withClickedColumn(state.sort, id, startDescending) }));
  return (
    <th scope="col" className={isCentred ? styles.centred : undefined} aria-sort={direction}>
      <button type="button" title={`Sort by ${name}`} onClick={sort}>
        {heading}
      </button>
    </th>
  );
}

export function TableHeader({ columns }: { columns: readonly Column[] }) {
  return (
    <thead className={styles.head}>
      <tr aria-rowindex={1}>
        {columns.map((column) => (
          <ColumnHeading key={column.id} column={column} />
        ))}
      </tr>
    </thead>
  );
}
