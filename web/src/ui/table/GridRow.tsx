import { type CSSProperties, memo } from 'react';
import type { Cat } from '../../core/model/cat';
import styles from './CatGrid.module.css';
import type { GridColumn } from './column';

interface GridRowProps<Item, Context> {
  item: Item;
  index: number;
  columns: readonly GridColumn<Item, Context>[];
  context: Context;
  isSelected: boolean;
  isDimmed: boolean;
}

/** Columns at least this wide hold long text that may be cut off, so they get a tooltip. */
const TOOLTIP_WIDTH = 120;

function heatProps(heat: number | undefined) {
  if (!heat) return {};
  return { 'data-heat': heat > 0 ? 'good' : 'bad', style: { '--heat': Math.abs(heat).toFixed(2) } as CSSProperties };
}

function Cell<Item, Context>({ column, item, context }: { column: GridColumn<Item, Context>; item: Item; context: Context }) {
  const className = column.isCentred ? styles.centred : undefined;
  if (column.render) return <td className={className}>{column.render(item, context)}</td>;
  const text = column.text?.(item, context) ?? column.sortValue(item, context) ?? '';
  const title = column.width >= TOOLTIP_WIDTH ? String(text) : undefined;
  return (
    <td className={className} data-tone={column.tone?.(item, context)} title={title} {...heatProps(column.heat?.(item, context))}>
      {text}
    </td>
  );
}

function GridRowView<Item extends { cat: Cat }, Context>(props: GridRowProps<Item, Context>) {
  const { item, index, columns, context, isSelected, isDimmed } = props;
  return (
    <tr
      className={styles.row}
      aria-rowindex={index + 2}
      aria-selected={isSelected}
      data-key={item.cat.key}
      data-dimmed={isDimmed || undefined}
      data-striped={index % 2 === 1 || undefined}
    >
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
