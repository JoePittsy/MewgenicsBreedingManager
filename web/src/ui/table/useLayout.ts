import { type CSSProperties, useMemo } from 'react';
import { useIsPhone } from '../../state/screen';
import type { GridColumn } from './column';
import { toPhoneRows } from './phoneRows';

interface Layout<Item, Context> {
  columns: readonly GridColumn<Item, Context>[];
  rowHeight: number;
  /** For the table itself. */
  style: CSSProperties;
  /** How many cats are on each row, or undefined if every column has its usual place. */
  phoneCats?: 'one' | 'two';
}

interface LayoutProps<Item, Context> {
  columns: readonly GridColumn<Item, Context>[];
  sortedBy: string | undefined;
  rowHeight: number;
}

/** Shows a table as columns side by side, or as rows of a few lines each on a phone. */
export function useLayout<Item, Context>({ columns, sortedBy, rowHeight }: LayoutProps<Item, Context>): Layout<Item, Context> {
  const isPhone = useIsPhone();
  return useMemo(() => {
    if (!isPhone) {
      const width = columns.reduce((sum, column) => sum + column.width, 0);
      return { columns, rowHeight, style: { width, '--row-height': `${rowHeight}px` } as CSSProperties };
    }
    const { columns: placed, lines, hasTwoCats } = toPhoneRows(columns, sortedBy);
    const height = lines.reduce((sum, line) => sum + line, 0);
    const style = { '--row-height': `${height}px`, '--lines': lines.map((line) => `${line}px`).join(' ') } as CSSProperties;
    return { columns: placed, rowHeight: height, style, phoneCats: hasTwoCats ? 'two' : 'one' };
  }, [isPhone, columns, sortedBy, rowHeight]);
}
