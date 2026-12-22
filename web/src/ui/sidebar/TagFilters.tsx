import { useNotesStore } from '../../state/notesStore';
import { useViewStore } from '../../state/viewStore';
import { useKnownTags } from '../../state/knownTags';
import { FilterButton } from './FilterButton';

/** Narrows whichever group is chosen above to pinned cats, or to those with a tag. */
export function TagFilters() {
  const tags = useKnownTags();
  const notes = useNotesStore((state) => state.notes);
  const { tagId, pinnedOnly } = useViewStore();
  const all = Object.values(notes);
  return (
    <section>
      <h2>Narrow down</h2>
      <FilterButton
        name="Pinned only"
        count={all.filter((note) => note.marks.includes('pinned')).length}
        isSelected={pinnedOnly}
        onSelect={() => useViewStore.setState({ pinnedOnly: !pinnedOnly })}
      />
      {tags.map(({ id, name, color }) => (
        <FilterButton
          key={id}
          name={name}
          color={color}
          count={all.filter((note) => note.tags.includes(id)).length}
          isSelected={tagId === id}
          onSelect={() => useViewStore.setState({ tagId: tagId === id ? null : id })}
        />
      ))}
    </section>
  );
}
