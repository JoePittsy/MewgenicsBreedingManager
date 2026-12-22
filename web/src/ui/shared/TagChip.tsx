import type { Tag } from '../../storage/settings';
import styles from './TagChip.module.css';

export function TagChip({ tag }: { tag: Tag }) {
  return (
    <span className={styles.chip}>
      <span className={styles.swatch} style={{ background: tag.color }} />
      {tag.name}
    </span>
  );
}
