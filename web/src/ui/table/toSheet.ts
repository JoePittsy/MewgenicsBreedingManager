import type { CellValue, Sheet } from '../../core/export/sheet';
import type { GridColumn } from './column';

function readCell<Item, Context>(column: GridColumn<Item, Context>, item: Item, context: Context): CellValue {
  const value = column.sortValue(item, context) ?? '';
  const text = column.text?.(item, context);
  if (text === undefined) return value;
  // Numbers that are only rounded for show stay numbers, so that a spreadsheet can add them up.
  return typeof value === 'number' && text !== '' && Number.isFinite(Number(text)) ? Number(text) : text;
}

/** Copies a table as it is shown: the same rows and columns, in the same order. */
export function toSheet<Item, Context>(
  items: readonly Item[],
  columns: readonly GridColumn<Item, Context>[],
  context: Context,
): Sheet {
  const written = columns.filter((column) => !column.isPicture);
  return {
    headings: written.map(({ name }) => name),
    rows: items.map((item) => written.map((column) => readCell(column, item, context))),
  };
}
