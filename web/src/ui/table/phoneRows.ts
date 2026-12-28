import type { GridColumn } from './column';

/**
 * Where a column goes in the rows on a phone, which are a few lines high: one or two cats at the top, then the stats,
 * then a note. The number that sums up the row is at the `end`, with room for a small one `under` it.
 */
export type PhonePlace = (typeof PLACES)[number];

/** In the order they are read out. */
const PLACES = ['cat', 'partner', 'stat', 'note', 'end', 'under'] as const;

/** Height of each line, in pixels. */
const ONE_CAT = 38;
const TWO_CATS = 64;
const STATS = 30;
const NOTE = 24;

export interface PhoneRows<Item, Context> {
  /** Only those that have a place. */
  columns: GridColumn<Item, Context>[];
  /** Heights of the lines in a row. */
  lines: number[];
  hasTwoCats: boolean;
}

/** Fits a table's columns into rows for a phone. What it is sorted by is always shown. */
export function toPhoneRows<Item, Context>(
  columns: readonly GridColumn<Item, Context>[],
  sortedBy: string | undefined,
): PhoneRows<Item, Context> {
  const sorted = columns.find(({ id }) => id === sortedBy);
  const taken = new Set<PhonePlace>();
  const places = new Map<string, PhonePlace>();
  for (const column of sorted ? [sorted, ...columns] : columns) {
    const place = column.phonePlace ?? (column === sorted ? 'note' : undefined);
    // Only stats share their place.
    if (!place || places.has(column.id) || (place !== 'stat' && taken.has(place))) continue;
    taken.add(place);
    places.set(column.id, place);
  }
  const placed = PLACES.flatMap((phonePlace) => {
    return columns
      .filter(({ id }) => places.get(id) === phonePlace)
      .map((column) => {
        const phoneLabel = column.phoneLabel ?? (column.phonePlace ? undefined : column.name);
        return { ...column, phonePlace, phoneLabel };
      });
  });
  const hasTwoCats = taken.has('partner');
  const lines = [hasTwoCats ? TWO_CATS : ONE_CAT, ...(taken.has('stat') ? [STATS] : []), ...(taken.has('note') ? [NOTE] : [])];
  return { columns: placed, lines, hasTwoCats };
}
