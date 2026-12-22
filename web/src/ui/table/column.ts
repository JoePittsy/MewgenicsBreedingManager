import type { ReactNode } from 'react';
import type { SortValue } from '../../core/cats/sorting';
import type { Tone } from '../shared/tones';
import type { Row, RowContext } from './row';

/** A column of any table with a cat on each row. */
export interface GridColumn<Item, Context> {
  id: string;
  /** Full name, used in the column menu and as the heading's tooltip. */
  name: string;
  /** Shorter heading, where the full name does not fit. */
  heading?: string;
  width: number;
  isCentred?: boolean;
  /** Numbers read best with the highest first. */
  startDescending?: boolean;
  sortValue(item: Item, context: Context): SortValue;
  /** Leave out to show the sort value. */
  text?(item: Item, context: Context): string;
  tone?(item: Item, context: Context): Tone | undefined;
  /** How strongly to colour the cell: green up to 1, and red down to -1. */
  heat?(item: Item, context: Context): number;
  /** Shows nothing that can be written down, so exports leave it out. */
  isPicture?: boolean;
  /** For cells that hold more than text. */
  render?(item: Item, context: Context): ReactNode;
}

/** Fight Club is about adventures, so it swaps the breeding columns for the class. */
export type ColumnUse = 'always' | 'breeding' | 'fightClub';

/** A column of the main list of cats. */
export interface Column extends GridColumn<Row, RowContext> {
  use?: ColumnUse;
}
