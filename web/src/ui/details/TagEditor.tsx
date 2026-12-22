import { type FormEvent, useState } from 'react';
import { useKnownTags } from '../../state/knownTags';
import { toggleCatTag, useNotesStore } from '../../state/notesStore';
import { deleteTag, saveTags } from '../../state/settingsStore';
import type { Tag } from '../../storage/settings';
import { Button } from '../shared/Button';
import styles from './DetailsPanel.module.css';

const FIRST_COLOR = '#f3a75c';

/** Creates a tag, or renames and recolours an existing one. */
function TagForm({ tag, catId, onDone }: { tag: Tag | null; catId: string; onDone(): void }) {
  const [name, setName] = useState(tag?.name ?? '');
  const [color, setColor] = useState(tag?.color ?? FIRST_COLOR);
  const save = (event: FormEvent) => {
    event.preventDefault();
    const id = tag?.id ?? crypto.randomUUID();
    saveTags([{ id, name: name.trim(), color }]);
    if (!tag) toggleCatTag(catId, id);
    onDone();
  };
  return (
    <form className={styles.tagForm} onSubmit={save}>
      <input type="color" aria-label="Tag colour" value={color} onChange={({ target }) => setColor(target.value)} />
      <input required autoFocus aria-label="Tag name" value={name} onChange={({ target }) => setName(target.value)} />
      <Button type="submit" look="primary" disabled={name.trim() === ''}>
        Save
      </Button>
      {tag && (
        <Button
          onClick={() => {
            deleteTag(tag.id);
            onDone();
          }}
        >
          Delete
        </Button>
      )}
      <Button onClick={onDone}>Cancel</Button>
    </form>
  );
}

/** Tags on this cat. Click a tag to put it on or take it off, double-click to change it. */
export function TagEditor({ catId }: { catId: string }) {
  const tags = useKnownTags();
  const own = useNotesStore((state) => state.notes[catId]?.tags);
  const [editing, setEditing] = useState<Tag | 'new' | null>(null);
  if (editing) {
    return <TagForm tag={editing === 'new' ? null : editing} catId={catId} onDone={() => setEditing(null)} />;
  }
  return (
    <div className={styles.buttons}>
      {tags.map((tag) => (
        <Button
          key={tag.id}
          pressed={own?.includes(tag.id) ?? false}
          title="Double-click to rename, recolour or delete"
          onClick={() => toggleCatTag(catId, tag.id)}
          onDoubleClick={() => setEditing(tag)}
        >
          <span className={styles.swatch} style={{ background: tag.color }} />
          {tag.name}
        </Button>
      ))}
      <Button onClick={() => setEditing('new')}>
        New tag
      </Button>
    </div>
  );
}
