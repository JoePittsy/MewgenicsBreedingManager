import { describe, expect, it } from 'vitest';
import { sortBy, type SortValue, withClickedColumn } from '../../src/core/cats/sorting';

interface Item {
  name: string;
  age: number | null;
}

const ITEMS: Item[] = [
  { name: 'Cat 10', age: 3 },
  { name: 'cat 2', age: null },
  { name: 'Ash', age: 3 },
  { name: '', age: 1 },
];
const valueOf = (item: Item, column: string): SortValue => item[column as keyof Item];
const sortNames = (...rules: [string, boolean][]) =>
  sortBy(ITEMS, rules.map(([column, descending]) => ({ column, descending })), valueOf).map((item) => item.name);

describe('sorting', () => {
  it('ignores case and counts numbers in names', () => {
    expect(sortNames(['name', false])).toEqual(['Ash', 'cat 2', 'Cat 10', '']);
  });

  it('keeps missing values last in both directions', () => {
    expect(sortNames(['name', true])).toEqual(['Cat 10', 'cat 2', 'Ash', '']);
    expect(sortNames(['age', true]).at(-1)).toBe('cat 2');
    expect(sortNames(['age', false]).at(-1)).toBe('cat 2');
  });

  it('settles ties with the earlier choice', () => {
    expect(sortNames(['age', true], ['name', false]).slice(0, 2)).toEqual(['Ash', 'Cat 10']);
  });

  it('flips the current column and puts a new one first', () => {
    const once = withClickedColumn([{ column: 'name', descending: false }], 'age', true);
    expect(once).toEqual([{ column: 'age', descending: true }, { column: 'name', descending: false }]);
    expect(withClickedColumn(once, 'age', true)[0]).toEqual({ column: 'age', descending: false });
  });
});
