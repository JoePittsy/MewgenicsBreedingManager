import { ageOf } from '../../core/cats/age';
import { GENDER_NAMES } from '../../core/cats/labels';
import { Labels } from '../marks/Labels';
import { CatFace } from '../shared/CatFace';
import styles from './NameCell.module.css';
import type { Row, RowContext } from './row';
import { FACE_SIZE } from './sizes';

/** Who a row is about: the cat's face, name, sex, age, and the player's marks on it. */
export function NameCell({ row: { cat, note }, context }: { row: Row; context: RowContext }) {
  const age = ageOf(cat, context.today);
  const facts = [GENDER_NAMES[cat.gender], age !== null && `age ${age}`].filter(Boolean).join(', ');
  return (
    <span className={styles.cell} data-small={context.smallRows || undefined}>
      {!context.smallRows && <CatFace cat={cat} size={FACE_SIZE} />}
      <span className={styles.text}>
        <span className={styles.name}>{cat.name}</span>
        <span className={styles.facts}>
          <span>{facts}</span>
          <Labels note={note} tags={context.tags} />
        </span>
      </span>
    </span>
  );
}
