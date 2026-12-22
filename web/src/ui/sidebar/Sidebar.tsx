import { useMemo } from 'react';
import type { CatFilter, GroupId } from '../../core/cats/filters';
import { type Page, showFilter, showPage, useViewStore } from '../../state/viewStore';
import { useFilterCounts, useRooms } from '../../state/visibleCats';
import { filterName } from '../filterNames';
import { NavButton } from './NavButton';
import styles from './Sidebar.module.css';
import { TagFilters } from './TagFilters';

const MAIN_GROUPS: readonly GroupId[] = ['everyone', 'alive', 'exceptional', 'donation', 'fightClub'];
const OTHER_GROUPS: readonly GroupId[] = ['away', 'gone'];

const PAGES: readonly [Page, string][] = [
  ['recommendations', 'Recommended actions'],
  ['scoring', 'Scoring'],
  ['pairs', 'Breeding pairs'],
  ['mutationPlanner', 'Mutation planner'],
  ['roomOptimizer', 'Room optimizer'],
  ['perfectPlanner', 'Perfect 7 planner'],
  ['familyTree', 'Family tree'],
  ['furniture', 'Furniture'],
];

export function Sidebar() {
  const page = useViewStore((state) => state.page);
  const current = useViewStore((state) => state.filter);
  const rooms = useRooms();
  const roomFilters = useMemo(() => rooms.map((room): CatFilter => `room:${room}`), [rooms]);
  const counts = useFilterCounts(useMemo(() => [...MAIN_GROUPS, ...roomFilters, ...OTHER_GROUPS], [roomFilters]));

  const showButtons = (filters: readonly CatFilter[]) =>
    filters.map((filter) => (
      <NavButton
        key={filter}
        name={filterName(filter)}
        count={counts.get(filter)}
        isCurrent={page === 'roster' && filter === current}
        onClick={() => showFilter(filter)}
      />
    ));
  return (
    <nav className={styles.sidebar} aria-label="Views and filters">
      <section>
        <h3>Filters</h3>
        {showButtons(MAIN_GROUPS)}
      </section>
      <section>
        <h3>Planning</h3>
        {PAGES.map(([id, name]) => (
          <NavButton key={id} name={name} isCurrent={page === id} onClick={() => showPage(id)} />
        ))}
      </section>
      <section>
        <h3>Rooms</h3>
        {showButtons(roomFilters)}
      </section>
      <section>
        <h3>Other</h3>
        {showButtons(OTHER_GROUPS)}
      </section>
      <TagFilters />
    </nav>
  );
}
