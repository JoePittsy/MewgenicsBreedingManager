import { type FormEvent, useState } from 'react';
import { toggleCatTag } from '../../state/notesStore';
import { deleteTag, saveTags } from '../../state/settingsStore';
import type { Tag } from '../../storage/settings';
import { Button } from '../shared/Button';
import inputs from '../shared/Input.module.css';
import styles from './TagMenu.module.css';

const FIRST_COLOR = '#3b82f6';

interface TagFormProps {
  /** Tag to change, or null to make a new one. */
  tag: Tag | null;
  /** Cats that a new tag goes on straight away. */
  catIds: readonly string[];
  onDone(): void;
}

export function TagForm({ tag, catIds, onDone }: TagFormProps) {
  const [name, setName] = useState(tag?.name ?? '');
  const [color, setColor] = useState(tag?.color ?? FIRST_COLOR);
  const save = (event: FormEvent) => {
    event.preventDefault();
    const id = tag?.id ?? crypto.randomUUID();
    saveTags([{ id, name: name.trim(), color }]);
    if (!tag && catIds.length > 0) toggleCatTag(catIds, id);
    onDone();
  };
  const remove = () => {
    if (tag) deleteTag(tag.id);
    onDone();
  };
  return (
    <form className={styles.form} onSubmit={save}>
      <input type="color" aria-label="Tag colour" value={color} onChange={({ target }) => setColor(target.value)} />
      <input
        required
        autoFocus
        className={inputs.input}
        aria-label="Tag name"
        placeholder="Tag name"
        value={name}
        onChange={({ target }) => setName(target.value)}
      />
      <div className={styles.buttons}>
        <Button type="submit" look="primary" disabled={name.trim() === ''}>
          Save
        </Button>
        <Button onClick={onDone}>Cancel</Button>
        {tag && (
          <Button look="danger" onClick={remove}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
