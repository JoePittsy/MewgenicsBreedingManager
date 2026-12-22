import { type SortRule, withClickedColumn } from '../../core/cats/sorting';
import styles from './Grid.module.css';
import type { GridColumn } from './column';

type HeadingColumn = Pick<GridColumn<never, never>, 'id' | 'name' | 'heading' | 'isCentred' | 'startDescending' | 'phonePlace'>;

interface GridHeaderProps {
  columns: readonly HeadingColumn[];
  sort: readonly SortRule[];
  onSort(sort: SortRule[]): void;
}

export function GridHeader({ columns, sort, onSort }: GridHeaderProps) {
  const directionOf = (id: string) => {
    const [first] = sort;
    if (first?.column !== id) return undefined;
    return first.descending ? 'descending' : 'ascending';
  };
  return (
    <thead className={styles.head}>
      <tr aria-rowindex={1}>
        {columns.map(({ id, name, heading = name, isCentred, startDescending = false, phonePlace }) => (
          <th
            key={id}
            scope="col"
            className={isCentred ? styles.centred : undefined}
            aria-sort={directionOf(id)}
            data-place={phonePlace}
          >
            <button
              type="button"
              title={`Sort by ${name}`}
              onClick={() => onSort(withClickedColumn(sort, id, startDescending))}
            >
              {heading}
            </button>
          </th>
        ))}
      </tr>
    </thead>
  );
}
