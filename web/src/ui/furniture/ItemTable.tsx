import { useMemo, useState } from 'react';
import { roomName } from '../../core/cats/labels';
import { sortBy, type SortRule, type SortValue, withClickedColumn } from '../../core/cats/sorting';
import { type FurnitureGroup, groupFurniture } from '../../core/house/furniture';
import { HOUSE_STATS } from '../../core/model/houseStats';
import type { FurnitureItem } from '../../core/model/save';
import { signed } from '../shared/format';
import inputs from '../shared/Input.module.css';
import page from '../shared/Page.module.css';
import tables from '../shared/Table.module.css';
import { STAT_NAMES, statValueTone } from './statNames';

interface ItemColumn {
  name: string;
  /** Numbers read best with the highest first. */
  isNumber: boolean;
  valueOf(group: FurnitureGroup): SortValue;
}

const COLUMNS: readonly ItemColumn[] = [
  { name: 'Name', isNumber: false, valueOf: ({ info }) => info.name },
  { name: 'Where', isNumber: false, valueOf: ({ room }) => (room ? roomName(room) : 'Storage') },
  { name: 'Count', isNumber: true, valueOf: ({ count }) => count },
  ...HOUSE_STATS.map((stat) => ({
    name: STAT_NAMES[stat],
    isNumber: true,
    valueOf: ({ info }: FurnitureGroup) => info.stats[stat] ?? 0,
  })),
  { name: 'Effect', isNumber: false, valueOf: ({ info }) => info.effect ?? null },
];

function useShownGroups(items: readonly FurnitureItem[], room: string | null, search: string, sort: readonly SortRule[]) {
  return useMemo(() => {
    const text = search.trim().toLowerCase();
    const groups = groupFurniture(items).filter((group) => {
      return (room === null || group.room === room) && group.info.name.toLowerCase().includes(text);
    });
    return sortBy(groups, sort, (group, name) => COLUMNS.find((column) => column.name === name)?.valueOf(group) ?? null);
  }, [items, room, search, sort]);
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
export function ItemTable({ items, room }: { items: readonly FurnitureItem[]; room: string | null }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<readonly SortRule[]>([{ column: 'Name', descending: false }]);
  const groups = useShownGroups(items, room, search, sort);
  const [first] = sort;
  const direction = first?.descending ? 'descending' : 'ascending';
  return (
    <section>
      <header className={page.head}>
        <h2>{room === null ? 'All furniture' : `Furniture in ${room ? roomName(room) : 'storage'}`}</h2>
        <input
          type="search"
          className={inputs.input}
          placeholder="Search furniture"
          aria-label="Search furniture"
          value={search}
          onChange={({ target }) => setSearch(target.value)}
        />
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
      {groups.length === 0 && <p className={page.empty}>No furniture to show.</p>}
    </section>
  );
}
