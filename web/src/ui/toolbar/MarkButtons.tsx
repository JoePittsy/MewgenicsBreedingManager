import { toggleMark, useNotesStore } from '../../state/notesStore';
import { useSelectedCats } from '../../state/selectedCats';
import type { Mark } from '../../storage/notes';
import { Button } from '../shared/Button';

const MARK_BUTTONS: readonly { mark: Mark; name: string; key: string }[] = [
  { mark: 'mustBreed', name: 'Must breed', key: 'M' },
  { mark: 'blocked', name: 'Breeding block', key: 'B' },
  { mark: 'pinned', name: 'Pin', key: 'P' },
];

/** Marks every selected cat at once, or clears the mark if they all have it. */
export function MarkButtons() {
  const cats = useSelectedCats();
  const notes = useNotesStore((state) => state.notes);
  const ids = cats.map((cat) => cat.id);
  return MARK_BUTTONS.map(({ mark, name, key }) => (
    <Button
      key={mark}
      disabled={ids.length === 0}
      pressed={ids.length > 0 && ids.every((id) => notes[id]?.marks.includes(mark))}
      title={ids.length === 0 ? 'Select one or more cats first' : `Shortcut in the table: ${key}`}
      onClick={() => toggleMark(ids, mark)}
    >
      {name}
    </Button>
  ));
}
