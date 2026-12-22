import { type CSSProperties, memo } from 'react';
import styles from './Grid.module.css';
import type { GridColumn } from './column';

interface GridRowProps<Item, Context> {
  item: Item;
  index: number;
  columns: readonly GridColumn<Item, Context>[];
  context: Context;
  isSelected: boolean;
}

function heatProps(heat: number | undefined) {
  if (!heat) return {};
  return { 'data-heat': heat > 0 ? 'good' : 'bad', style: { '--heat': Math.abs(heat).toFixed(2) } as CSSProperties };
}

interface CellProps<Item, Context> {
  column: GridColumn<Item, Context>;
  item: Item;
  context: Context;
}

function Cell<Item, Context>({ column, item, context }: CellProps<Item, Context>) {
  const className = [column.isCentred && styles.centred, column.isStrong && styles.strong].filter(Boolean).join(' ');
  const onPhone = { 'data-place': column.phonePlace, 'data-label': column.phoneLabel };
  if (column.render) {
    return (
      <td className={className} {...onPhone}>
        {column.render(item, context)}
      </td>
    );
  }
  const text = column.text?.(item, context) ?? column.sortValue(item, context) ?? '';
  if (column.isLong) {
    return (
      <td title={String(text)} data-tone={column.tone?.(item, context)} {...onPhone}>
        <span className={styles.long}>{text}</span>
      </td>
    );
  }
  return (
    <td
      className={className}
      data-tone={column.tone?.(item, context)}
      {...onPhone}
      {...heatProps(column.heat?.(item, context))}
    >
      {text}
    </td>
  );
}

function GridRowView<Item extends object, Context>(props: GridRowProps<Item, Context>) {
  const { item, index, columns, context, isSelected } = props;
  return (
    <tr className={styles.row} aria-rowindex={index + 2} aria-selected={isSelected} data-row={index}>
      {columns.map((column) => (
        <Cell key={column.id} column={column} item={item} context={context} />
      ))}
    </tr>
  );
}

function isShallowEqual<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T)[]).every((key) => a[key] === b[key]);
}

/** An item is rebuilt whenever the list is, so what is inside it decides whether to redraw. */
function isSameRow<Item extends object, Context>(before: GridRowProps<Item, Context>, after: GridRowProps<Item, Context>): boolean {
  const { item: oldItem, ...oldRest } = before;
  const { item: newItem, ...newRest } = after;
  return isShallowEqual(oldItem, newItem) && isShallowEqual(oldRest, newRest);
}

export const GridRow = memo(GridRowView, isSameRow) as typeof GridRowView;
