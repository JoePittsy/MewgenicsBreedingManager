import { type KeyboardEvent, type MouseEvent, useRef } from 'react';
import type { SortRule } from '../../core/cats/sorting';
import { clearSelection } from '../../state/viewStore';
import type { GridColumn } from './column';
import styles from './Grid.module.css';
import { GridHeader } from './GridHeader';
import { GridRow } from './GridRow';
import { nextIndex } from './nextIndex';
import phoneRows from './PhoneRows.module.css';
import { ROW_HEIGHT } from './sizes';
import { useKeepInView } from './useKeepInView';
import { useLayout } from './useLayout';
import { useVirtualRows } from './useVirtualRows';

export interface GridProps<Item, Context> {
  label: string;
  /** In the order to show them. */
  items: readonly Item[];
  columns: readonly GridColumn<Item, Context>[];
  /** What the columns need to know besides the item. */
  context: Context;
  sort: readonly SortRule[];
  onSort(sort: SortRule[]): void;
  rowHeight?: number;
  /** Shown when there are no items. */
  emptyText: string;
}

interface GridChoice<Item> {
  /** What tells one item from another. */
  keyOf(item: Item): string;
  isSelected(item: Item): boolean;
  /** Key of the item that the arrow keys start from. It is kept in view. */
  current: string | null;
  /** Called with a click, or without one when the item was reached with the keyboard. */
  onChoose(item: Item, click?: MouseEvent): void;
  /** For keys that the table has no use for itself. */
  onOtherKey?(key: string): void;
}

/** Stands in for rows that are scrolled out of view, so the scrollbar stays the right size. */
function Spacer({ height }: { height: number }) {
  return height > 0 && <tr aria-hidden style={{ height }} />;
}

function useKeyboard<Item, Context>(props: GridProps<Item, Context> & GridChoice<Item>, findCurrent: () => number) {
  const { items, onChoose, onOtherKey } = props;
  return (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') clearSelection();
    const next = items[nextIndex(event.key, findCurrent(), items.length - 1)];
    if (next) {
      event.preventDefault();
      onChoose(next);
    } else onOtherKey?.(event.key);
  };
}

/** A long table that can be sorted, and whose rows can be chosen with a click or the arrow keys. */
export function Grid<Item extends object, Context>(props: GridProps<Item, Context> & GridChoice<Item>) {
  const { items, context, sort, keyOf, current } = props;
  const { rowHeight: usualHeight = ROW_HEIGHT } = props;
  const layout = useLayout({ columns: props.columns, sortedBy: sort[0]?.column, rowHeight: usualHeight });
  const { columns, rowHeight, phoneCats } = layout;
  const scroller = useRef<HTMLDivElement>(null);
  const { first, end } = useVirtualRows(scroller, items.length, rowHeight);
  const findCurrent = () => items.findIndex((item) => keyOf(item) === current);
  const onKeyDown = useKeyboard(props, findCurrent);
  useKeepInView({ scroller, current, findCurrent, rowHeight });
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const row = (event.target as HTMLElement).closest('tr')?.dataset.row;
    const item = items[Number(row)];
    if (item) props.onChoose(item, event);
  };
  const rows = items.slice(first, end).map((item, i) => {
    const isSelected = props.isSelected(item);
    return <GridRow key={keyOf(item)} index={first + i} {...{ item, columns, context, isSelected }} />;
  });
  return (
    <div className={styles.grid} data-small={rowHeight < ROW_HEIGHT || undefined}>
      <div ref={scroller} className={styles.scroller} role="region" aria-label={props.label} tabIndex={0} onKeyDown={onKeyDown}>
        <table
          className={`${styles.table} ${phoneRows.table}`}
          style={layout.style}
          data-cats={phoneCats}
          aria-rowcount={items.length + 1}
        >
          {!phoneCats && (
            <colgroup>
              {columns.map((column) => (
                <col key={column.id} style={{ width: column.width }} />
              ))}
            </colgroup>
          )}
          <GridHeader columns={columns} sort={sort} onSort={props.onSort} />
          <tbody onClick={onClick}>
            <Spacer height={first * rowHeight} />
            {rows}
            <Spacer height={(items.length - end) * rowHeight} />
          </tbody>
        </table>
        {items.length === 0 && <p className={styles.empty}>{props.emptyText}</p>}
      </div>
    </div>
  );
}
