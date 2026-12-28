import { GROUPS } from '../../core/cats/filters';
import { roomName } from '../../core/cats/labels';
import { withClickedColumn } from '../../core/cats/sorting';
import { useKnownTags } from '../../state/knownTags';
import { type MarkFilter, showPage, useViewStore } from '../../state/viewStore';
import { useGroupCounts, useRooms } from '../../state/visibleCats';
import { MARKS } from '../../storage/notes';
import { MARK_NAMES } from '../marks/markNames';
import { Button } from '../shared/Button';
import inputs from '../shared/Input.module.css';
import { Segments } from '../shared/Segments';
import { Select } from '../shared/Select';
import { SCORE_COLUMN } from '../table/columns';
import { SORT_COLUMNS } from '../table/useRows';
import toolbar from '../toolbar/Toolbar.module.css';
import styles from './Roster.module.css';
import { GROUP_HINTS, GROUP_NAMES } from './groupNames';

const { setState } = useViewStore;

/** Stands for no filter at all. */
const ANY = 'any';
const SORT_NAMES = Object.fromEntries(SORT_COLUMNS.map(({ id, name }) => [id, name]));

export function GroupPicker() {
  const group = useViewStore((state) => state.group);
  const counts = useGroupCounts();
  const options = GROUPS.map((id) => ({
    id,
    hint: GROUP_HINTS[id],
    name: (
      <>
        {GROUP_NAMES[id]} <span className={styles.count}>{counts[id]}</span>
      </>
    ),
  }));
  return <Segments label="Which cats" options={options} value={group} onChange={(next) => setState({ group: next })} />;
}

export function SearchBox() {
  const search = useViewStore((state) => state.search);
  return (
    <input
      type="search"
      className={`${inputs.input} ${toolbar.search}`}
      placeholder="Search names and abilities"
      aria-label="Search names, abilities and mutations"
      value={search}
      onChange={({ target }) => setState({ search: target.value })}
    />
  );
}

export function RoomFilter() {
  const room = useViewStore((state) => state.room);
  const options = { [ANY]: 'Any room', ...Object.fromEntries(useRooms().map((id) => [id, roomName(id)])) };
  return (
    <Select hidesLabel label="Room" options={options} value={room ?? ANY} onChange={(id) => setState({ room: id === ANY ? null : id })} />
  );
}

export function MarkFilterSelect() {
  const marked = useViewStore((state) => state.marked);
  const tags = useKnownTags();
  const options: Record<string, string> = {
    [ANY]: 'Any mark',
    ...Object.fromEntries(MARKS.map((mark) => [mark, MARK_NAMES[mark]])),
    ...Object.fromEntries(tags.map(({ id, name }) => [`tag:${id}`, name])),
  };
  return (
    <Select<string>
      hidesLabel
      label="Marked"
      options={options}
      value={marked ?? ANY}
      onChange={(id) => setState({ marked: id === ANY ? null : (id as MarkFilter) })}
    />
  );
}

export function SortSelect() {
  const sort = useViewStore((state) => state.sort);
  const choose = (id: string) => {
    const column = SORT_COLUMNS.find((option) => option.id === id);
    setState({ sort: withClickedColumn(sort, id, column?.startDescending ?? false) });
  };
  const current = sort[0]?.column ?? 'total';
  return (
    <>
      <Select label="Sort by" options={SORT_NAMES} value={current} onChange={choose} />
      {current === SCORE_COLUMN.id && <Button onClick={() => showPage('scoring')}>Set up scoring</Button>}
    </>
  );
}
