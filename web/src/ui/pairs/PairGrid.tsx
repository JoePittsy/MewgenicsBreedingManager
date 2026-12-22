import { useMemo } from 'react';
import type { Pair } from '../../core/breeding/pair';
import { type SortRule, sortBy } from '../../core/cats/sorting';
import type { Cat } from '../../core/model/cat';
import { selectCats, useViewStore } from '../../state/viewStore';
import type { GridColumn } from '../table/column';
import { Grid } from '../table/Grid';

/** The same whichever way round the cats are. */
export function pairKey(a: number, b: number): string {
  return `${Math.min(a, b)} ${Math.max(a, b)}`;
}

/** The two cats that are selected, as a key, or null if there are more or fewer. */
function useSelectedPair(): string | null {
  return useViewStore(({ selected }) => {
    const [a, b] = selected;
    return a !== undefined && b !== undefined && selected.size === 2 ? pairKey(a, b) : null;
  });
}

interface PairGridProps<T, Context> {
  label: string;
  /** Best first. */
  items: readonly T[];
  columns: readonly GridColumn<T, Context>[];
  context: Context;
  catsOf(item: T): readonly [Cat, Cat];
  /** Empty to keep the order of `items`. */
  sort: readonly SortRule[];
  onSort(sort: SortRule[]): void;
  emptyText: string;
}

/** A table with two cats on each row. Choosing a row shows what their kittens would be like. */
export function PairGrid<T extends object, Context>({ items, catsOf, ...props }: PairGridProps<T, Context>) {
  const { sort, columns, context } = props;
  const current = useSelectedPair();
  const sorted = useMemo(() => {
    if (sort.length === 0) return items;
    const byId = new Map(columns.map((column) => [column.id, column]));
    return sortBy(items, sort, (item, id) => byId.get(id)?.sortValue(item, context) ?? null);
  }, [items, sort, columns, context]);
  const keyOf = (item: T) => {
    const [a, b] = catsOf(item);
    return pairKey(a.key, b.key);
  };
  return (
    <Grid
      {...props}
      items={sorted}
      keyOf={keyOf}
      isSelected={(item) => keyOf(item) === current}
      current={current}
      onChoose={(item) => selectCats(catsOf(item).map(({ key }) => key))}
    />
  );
}

export const catsOfPair = ({ a, b }: Pair) => [a, b] as const;
