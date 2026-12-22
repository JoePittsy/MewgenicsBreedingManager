import type { ReactNode } from 'react';
import type { SortValue } from '../../core/cats/sorting';
import type { Tone } from '../shared/tones';
import type { Row, RowContext } from './row';

/** Fight Club is about adventures, so it swaps the breeding columns for the class. */
export type ColumnUse = 'always' | 'breeding' | 'fightClub';

export interface Column {
  id: string;
  /** Full name, used in the column menu and as the heading's tooltip. */
  name: string;
  /** Shorter heading, where the full name does not fit. */
  heading?: string;
  width: number;
  use?: ColumnUse;
  isCentred?: boolean;
  /** Numbers read best with the highest first. */
  startDescending?: boolean;
  sortValue(row: Row, context: RowContext): SortValue;
  /** Leave out to show the sort value. */
  text?(row: Row, context: RowContext): string;
  tone?(row: Row, context: RowContext): Tone | undefined;
  /** For cells that hold more than text. */
  render?(row: Row, context: RowContext): ReactNode;
}
