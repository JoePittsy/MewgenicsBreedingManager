import type { ReactNode } from 'react';
import type { SortValue } from '../../core/cats/sorting';
import type { Tone } from '../shared/tones';
import type { PhonePlace } from './phoneRows';
import type { Row, RowContext } from './row';

/** A column of a `Grid`. */
export interface GridColumn<Item, Context> {
  id: string;
  /** Full name, used in menus, in exports and as the heading's tooltip. */
  name: string;
  /** Shorter heading, or a picture, where the full name does not fit. */
  heading?: ReactNode;
  width: number;
  /** Left out on a phone if it has none, unless the table is sorted by it. */
  phonePlace?: PhonePlace | undefined;
  /** What to call the value on a phone, where it has no heading. */
  phoneLabel?: string | undefined;
  isCentred?: boolean;
  /** For lists that may take two lines, where rows are tall enough. */
  isLong?: boolean;
  /** For the number that sums up the rest. */
  isStrong?: boolean;
  /** Numbers read best with the highest first. */
  startDescending?: boolean;
  sortValue(item: Item, context: Context): SortValue;
  /** Leave out to show the sort value. */
  text?(item: Item, context: Context): string;
  tone?(item: Item, context: Context): Tone | undefined;
  /** How strongly to colour the cell: green up to 1, and red down to -1. */
  heat?(item: Item, context: Context): number;
  /** For cells that hold more than text. */
  render?(item: Item, context: Context): ReactNode;
}

/** A column of the main list of cats. */
export type Column = GridColumn<Row, RowContext>;
