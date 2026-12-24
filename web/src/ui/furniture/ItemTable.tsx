import { useMemo, useState } from 'react';
import { roomName } from '../../core/cats/labels';
import { sortBy, type SortRule, type SortValue, withClickedColumn } from '../../core/cats/sorting';
import { type FurnitureGroup, groupFurniture } from '../../core/house/furniture';
import { HOUSE_STATS } from '../../core/model/houseStats';
import type { FurnitureItem } from '../../core/model/save';
import { signed } from '../shared/format';
import inputs from '../shared/Input.module.css';
import page from '../shared/Page.module.css';
import { Select } from '../shared/Select';
import tables from '../shared/Table.module.css';
import styles from './Furniture.module.css';
import { STAT_NAMES, statValueTone } from './statNames';

interface ItemColumn {
  name: string;
  /** Numbers read best with the highest first. */
  isNumber: boolean;
  valueOf(group: FurnitureGroup): SortValue;
}

const COLUMNS: readonly ItemColumn[] = [
  { name: 'Name', isNumber: false, valueOf: ({ info }) => info.name },
  { name: 'Where', isNumber: false, valueOf: ({ room }) => placeOf(room) },
  { name: 'Count', isNumber: true, valueOf: ({ count }) => count },
  ...HOUSE_STATS.map((stat) => ({
    name: STAT_NAMES[stat],
    isNumber: true,
    valueOf: ({ info }: FurnitureGroup) => info.stats[stat] ?? 0,
  })),
  { name: 'Effect', isNumber: false, valueOf: ({ info }) => info.effect ?? null },
];

const STORAGE = 'Storage';
const ANY = 'Any room';

const placeOf = (room: string) => (room ? roomName(room) : STORAGE);

/** The rooms that hold any furniture, by name. */
function usePlaces(items: readonly FurnitureItem[]): Record<string, string> {
  return useMemo(() => {
    const names = [...new Set(items.map(({ room }) => placeOf(room)))].sort();
    return { [ANY]: ANY, ...Object.fromEntries(names.map((name) => [name, name])) };
  }, [items]);
}

function useShownGroups(items: readonly FurnitureItem[], place: string, search: string, sort: readonly SortRule[]) {
  return useMemo(() => {
    const text = search.trim().toLowerCase();
    const groups = groupFurniture(items).filter((group) => {
      return (place === ANY || placeOf(group.room) === place) && group.info.name.toLowerCase().includes(text);
    });
    return sortBy(groups, sort, (group, name) => COLUMNS.find((column) => column.name === name)?.valueOf(group) ?? null);
  }, [items, place, search, sort]);
}

function ItemRow({ group }: { group: FurnitureGroup }) {
  return (
    <tr>
      {COLUMNS.map(({ name, valueOf }) => {
        const value = valueOf(group);
        if (typeof value !== 'number' || name === 'Count') return <td key={name}>{value}</td>;
        return (
          <td key={name} data-tone={statValueTone(value)}>
            {signed(value)}
          </td>
        );
      })}
    </tr>
  );
}

/** Every piece of furniture, with identical ones in a room on one line. */
export function ItemTable({ items }: { items: readonly FurnitureItem[] }) {
  const places = usePlaces(items);
  const [chosen, setPlace] = useState(ANY);
  const place = chosen in places ? chosen : ANY; // The last piece may have left the room.
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<readonly SortRule[]>([{ column: 'Name', descending: false }]);
  const groups = useShownGroups(items, place, search, sort);
  const [first] = sort;
  const direction = first?.descending ? 'descending' : 'ascending';
  return (
    <section>
      <header className={page.head}>
        <h2>All furniture</h2>
        <div className={styles.filters}>
          <Select hidesLabel label="Room" options={places} value={place} onChange={setPlace} />
          <input
            type="search"
            className={inputs.input}
            placeholder="Search furniture"
            aria-label="Search furniture"
            value={search}
            onChange={({ target }) => setSearch(target.value)}
          />
        </div>
      </header>
      <div className={tables.wide}>
        <table className={tables.table}>
          <thead>
            <tr>
              {COLUMNS.map(({ name, isNumber }) => (
                <th key={name} aria-sort={first?.column === name ? direction : undefined}>
                  <button type="button" onClick={() => setSort(withClickedColumn(sort, name, isNumber))}>
                    {name}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <ItemRow key={group.id} group={group} />
            ))}
          </tbody>
        </table>
      </div>
      {groups.length === 0 && <p className={page.empty}>No furniture</p>}
    </section>
  );
}
