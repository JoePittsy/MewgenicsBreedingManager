import { type CatNote, MARKS } from '../../storage/notes';
import type { Tag } from '../../storage/settings';
import { Swatch } from '../shared/Swatch';
import styles from './Labels.module.css';
import { MARK_NAMES } from './markNames';

interface LabelsProps {
  note: CatNote;
  tags: ReadonlyMap<string, Tag>;
  /** Shows the names of tags, and not just their colours. */
  isFull?: boolean;
}

/** The player's marks and tags on a cat. */
export function Labels({ note, tags, isFull = false }: LabelsProps) {
  return (
    <>
      {MARKS.filter((mark) => note.marks.includes(mark)).map((mark) => (
        <span key={mark} className={styles.label} data-mark={mark}>
          {MARK_NAMES[mark]}
        </span>
      ))}
      {note.tags.map((id) => {
        const tag = tags.get(id);
        if (!tag) return null;
        if (!isFull) return <Swatch key={id} color={tag.color} title={tag.name} />;
        return (
          <span key={id} className={styles.label}>
            <Swatch color={tag.color} /> {tag.name}
          </span>
        );
      })}
    </>
  );
}
