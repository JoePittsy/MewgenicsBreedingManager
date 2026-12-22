import { useKnownTags } from '../../state/knownTags';
import { useNotesStore } from '../../state/notesStore';
import { useViewStore } from '../../state/viewStore';
import { NavButton } from './NavButton';

/** Narrows whichever list is on show to the cats with one tag. */
export function TagFilters() {
  const tags = useKnownTags();
  const notes = Object.values(useNotesStore((state) => state.notes));
  const current = useViewStore((state) => state.tagId);
  if (tags.length === 0) return null;
  return (
    <section>
      <h3>Only with tag</h3>
      {tags.map(({ id, name, color }) => (
        <NavButton
          key={id}
          name={name}
          color={color}
          count={notes.filter((note) => note.tags.includes(id)).length}
          isCurrent={id === current}
          onClick={() => useViewStore.setState({ page: 'roster', tagId: id === current ? null : id })}
        />
      ))}
    </section>
  );
}
