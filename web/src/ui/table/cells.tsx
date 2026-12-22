import { toggleMark } from '../../state/notesStore';
import type { Mark } from '../../storage/notes';
import type { Tag } from '../../storage/settings';
import { Swatch } from '../shared/Swatch';

interface MarkBoxProps {
  catId: string;
  mark: Mark;
  name: string;
  isOn: boolean;
}

/** Skipped by the Tab key, because the table has a letter key for each mark. */
export function MarkBox({ catId, mark, name, isOn }: MarkBoxProps) {
  return (
    <input
      type="checkbox"
      aria-label={name}
      checked={isOn}
      tabIndex={-1}
      onClick={(event) => event.stopPropagation()}
      onChange={() => toggleMark([catId], mark)}
    />
  );
}

export function TagSwatches({ ids, tags }: { ids: readonly string[]; tags: ReadonlyMap<string, Tag> }) {
  return ids.map((id) => {
    const tag = tags.get(id);
    return tag && <Swatch key={id} color={tag.color} title={tag.name} />;
  });
}
