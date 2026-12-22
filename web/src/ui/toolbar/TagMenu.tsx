import { useState } from 'react';
import { useKnownTags } from '../../state/knownTags';
import { toggleCatTag, useNotesStore } from '../../state/notesStore';
import { useSelectedCats } from '../../state/selectedCats';
import type { Tag } from '../../storage/settings';
import { Button } from '../shared/Button';
import { Menu } from '../shared/Menu';
import { Swatch } from '../shared/Swatch';
import { TagForm } from './TagForm';
import styles from './TagMenu.module.css';

/** Puts tags on the selected cats, and is where tags are made and changed. */
export function TagMenu() {
  const tags = useKnownTags();
  const notes = useNotesStore((state) => state.notes);
  const ids = useSelectedCats().map((cat) => cat.id);
  const [editing, setEditing] = useState<Tag | 'new' | null>(null);
  return (
    <Menu label="Tags">
      {tags.map((tag) => (
        <div key={tag.id} className={styles.tag}>
          <label>
            <input
              type="checkbox"
              disabled={ids.length === 0}
              checked={ids.length > 0 && ids.every((id) => notes[id]?.tags.includes(tag.id))}
              onChange={() => toggleCatTag(ids, tag.id)}
            />
            <Swatch color={tag.color} />
            {tag.name}
          </label>
          <Button onClick={() => setEditing(tag)}>Edit</Button>
        </div>
      ))}
      {ids.length === 0 && <p className={styles.hint}>Select one or more cats to tag them.</p>}
      {editing ? (
        <TagForm
          key={editing === 'new' ? 'new' : editing.id}
          tag={editing === 'new' ? null : editing}
          catIds={ids}
          onDone={() => setEditing(null)}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>New tag</Button>
      )}
    </Menu>
  );
}
