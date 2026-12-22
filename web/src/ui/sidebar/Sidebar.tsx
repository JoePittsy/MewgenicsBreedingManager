import { useMemo } from 'react';
import type { CatFilter, GroupId } from '../../core/cats/filters';
import { ROOM_NAMES, type RoomId } from '../../core/model/rooms';
import { useSaveStore } from '../../state/saveStore';
import { useViewStore } from '../../state/viewStore';
import { useFilterCounts } from '../../state/visibleCats';
import { FilterButton } from './FilterButton';
import styles from './Sidebar.module.css';
import { TagFilters } from './TagFilters';

const GROUP_NAMES: Record<GroupId, string> = {
  alive: 'All living cats',
  adventure: 'On an adventure',
  canAdventure: 'Ready for adventure',
  exceptional: 'Exceptional breeders',
  donation: 'Donation candidates',
  gone: 'Gone',
  everyone: 'Every cat ever',
};
const GROUPS = Object.keys(GROUP_NAMES) as GroupId[];
const NO_ROOMS: readonly RoomId[] = [];

export function Sidebar() {
  const rooms = useSaveStore((state) => state.open?.save.unlockedRooms ?? NO_ROOMS);
  const selected = useViewStore((state) => state.filter);
  const counts = useFilterCounts(useMemo(() => [...GROUPS, ...rooms], [rooms]));

  const button = (filter: CatFilter, name: string) => (
    <FilterButton
      key={filter}
      name={name}
      count={counts.get(filter) ?? 0}
      isSelected={selected === filter}
      onSelect={() => useViewStore.setState({ filter })}
    />
  );
  return (
    <nav className={styles.sidebar} aria-label="Filter cats">
      <section>
        <h2>Cats</h2>
        {GROUPS.map((group) => button(group, GROUP_NAMES[group]))}
      </section>
      <section>
        <h2>Rooms</h2>
        {rooms.map((room) => button(room, ROOM_NAMES[room]))}
      </section>
      <TagFilters />
    </nav>
  );
}
