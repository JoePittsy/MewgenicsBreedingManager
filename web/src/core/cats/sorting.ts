export type SortValue = string | number | null;

export interface SortRule {
  column: string;
  descending: boolean;
}

/** Older choices settle ties, so clicking Age then Name sorts by name, then by age. */
const MAX_RULES = 3;

/** The rules after a column heading is clicked: a new column goes first, the current one flips. */
export function withClickedColumn(rules: readonly SortRule[], column: string, startDescending: boolean): SortRule[] {
  const [first] = rules;
  const descending = first?.column === column ? !first.descending : startDescending;
  return [{ column, descending }, ...rules.filter((rule) => rule.column !== column)].slice(0, MAX_RULES);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function compare(a: SortValue, b: SortValue, descending: boolean): number {
  if (a === b) return 0;
  // Unknown values go last, whichever way the column is sorted.
  if (a === null || a === '') return 1;
  if (b === null || b === '') return -1;
  const order = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));
  return descending ? -order : order;
}

/** Sorts a copy of `items`. Each value is looked up once per item rather than once per comparison. */
export function sortBy<T>(
  items: readonly T[],
  rules: readonly SortRule[],
  valueOf: (item: T, column: string) => SortValue,
): T[] {
  const keyed = items.map((item) => ({ item, values: rules.map((rule) => valueOf(item, rule.column)) }));
  keyed.sort((a, b) => {
    for (let i = 0; i < rules.length; i++) {
      const order = compare(a.values[i] ?? null, b.values[i] ?? null, rules[i]?.descending ?? false);
      if (order !== 0) return order;
    }
    return 0;
  });
  return keyed.map(({ item }) => item);
}
