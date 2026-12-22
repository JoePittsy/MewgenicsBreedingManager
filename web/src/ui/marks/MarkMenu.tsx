import { useState } from 'react';
import type { Cat } from '../../core/model/cat';
import { useKnownTags } from '../../state/knownTags';
import { toggleCatTag, toggleMark, useNotesStore } from '../../state/notesStore';
import { type CatNote, EMPTY_NOTE } from '../../storage/notes';
import type { Tag } from '../../storage/settings';
import { Button } from '../shared/Button';
import { Menu } from '../shared/Menu';
import { Swatch } from '../shared/Swatch';
import { MARK_KEYS, MARK_NAMES } from './markNames';
import styles from './MarkMenu.module.css';
import { TagForm } from './TagForm';

/** Puts marks and tags on cats, or takes them off if they all have them. Also where tags are made and changed. */
export function MarkMenu({ cats }: { cats: readonly Cat[] }) {
  const tags = useKnownTags();
  const notes = useNotesStore((state) => state.notes);
  const [editing, setEditing] = useState<Tag | 'new' | null>(null);
  const ids = cats.map((cat) => cat.id);
  const doAll = (has: (note: CatNote) => boolean) => ids.every((id) => has(notes[id] ?? EMPTY_NOTE));
  return (
    <Menu label="Mark">
      {Object.entries(MARK_KEYS).map(([key, mark]) => (
        <label key={mark} title={`Shortcut in the list: ${key.toUpperCase()}`}>
          <input
            type="checkbox"
            checked={doAll((note) => note.marks.includes(mark))}
            onChange={() => toggleMark(ids, mark)}
          />
          {MARK_NAMES[mark]}
        </label>
      ))}
      <hr />
      {tags.map((tag) => (
        <div key={tag.id} className={styles.tag}>
          <label>
            <input
              type="checkbox"
              checked={doAll((note) => note.tags.includes(tag.id))}
              onChange={() => toggleCatTag(ids, tag.id)}
            />
            <Swatch color={tag.color} />
            {tag.name}
          </label>
          <Button isSmall onClick={() => setEditing(tag)}>
            Edit
          </Button>
        </div>
      ))}
      {editing ? (
        <TagForm
          key={editing === 'new' ? 'new' : editing.id}
          tag={editing === 'new' ? null : editing}
          catIds={ids}
          onDone={() => setEditing(null)}
        />
      ) : (
        <Button isSmall onClick={() => setEditing('new')}>
          New tag
        </Button>
      )}
    </Menu>
  );
}
