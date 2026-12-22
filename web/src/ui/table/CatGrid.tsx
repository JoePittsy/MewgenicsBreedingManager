import { type CSSProperties, type MouseEvent, useRef } from 'react';
import type { SortRule } from '../../core/cats/sorting';
import type { Cat } from '../../core/model/cat';
import { clickCat } from '../../state/selectionActions';
import { useViewStore } from '../../state/viewStore';
import styles from './CatGrid.module.css';
import type { GridColumn } from './column';
import { GridHeader } from './GridHeader';
import { GridRow } from './GridRow';
import { ROW_HEIGHT } from './sizes';
import { useGridKeys } from './useGridKeys';
import { useKeepInView } from './useKeepInView';
import { useVirtualRows } from './useVirtualRows';

interface CatGridProps<Item, Context> {
  label: string;
  /** In the order to show them. */
  items: readonly Item[];
  columns: readonly GridColumn<Item, Context>[];
  /** What the columns need to know besides the item. */
  context: Context;
  sort: readonly SortRule[];
  onSort(sort: SortRule[]): void;
  rowHeight?: number;
  /** Shown when there are no cats. */
  emptyText: string;
}

/** Stands in for rows that are scrolled out of view, so the scrollbar stays the right size. */
function Spacer({ height }: { height: number }) {
  return height > 0 && <tr aria-hidden style={{ height }} />;
}

/** A long table with a cat on each row, which can be sorted, selected and moved through with the keyboard. */
export function CatGrid<Item extends { cat: Cat }, Context>(props: CatGridProps<Item, Context>) {
  const { label, items, columns, context, sort, onSort, rowHeight = ROW_HEIGHT, emptyText } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const selected = useViewStore((state) => state.selected);
  const { first, end } = useVirtualRows(scroller, items.length, rowHeight);
  const onKeyDown = useGridKeys(items);
  useKeepInView(scroller, items, rowHeight);
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const key = (event.target as HTMLElement).closest('tr')?.dataset.key;
    if (key) clickCat(Number(key), items.map(({ cat }) => cat.key), event);
  };
  return (
    <div className={styles.grid}>
      <div
        ref={scroller}
        className={styles.scroller}
        data-small={rowHeight < ROW_HEIGHT || undefined}
        role="region"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <table
          className={styles.table}
          style={{ width: columns.reduce((sum, column) => sum + column.width, 0), '--row-height': `${rowHeight}px` } as CSSProperties}
          aria-rowcount={items.length + 1}
        >
          <colgroup>
            {columns.map((column) => (
              <col key={column.id} style={{ width: column.width }} />
            ))}
          </colgroup>
          <GridHeader columns={columns} sort={sort} onSort={onSort} />
          <tbody onClick={onClick}>
            <Spacer height={first * rowHeight} />
            {items.slice(first, end).map((item, i) => (
              <GridRow
                key={item.cat.key}
                item={item}
                index={first + i}
                columns={columns}
                context={context}
                isSelected={selected.has(item.cat.key)}
              />
            ))}
            <Spacer height={(items.length - end) * rowHeight} />
          </tbody>
        </table>
        {items.length === 0 && <p className={styles.empty}>{emptyText}</p>}
      </div>
    </div>
  );
}
