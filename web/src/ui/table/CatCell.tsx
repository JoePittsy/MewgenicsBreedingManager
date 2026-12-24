import type { ReactNode } from 'react';
import type { Cat } from '../../core/model/cat';
import { CatFace } from '../shared/CatFace';
import styles from './CatCell.module.css';
import { FACE_SIZE } from './sizes';

interface CatCellProps {
  cat: Cat;
  /** Shown below the name. Those that are empty are left out. */
  facts: readonly string[];
  /** Puts everything on one line, without the face. */
  isSmall?: boolean;
  /** Leaves out the facts of a cat with labels when there is no room for both. */
  putsLabelsFirst?: boolean;
  /** Labels to show after the facts. */
  children?: ReactNode;
}

/** A cat in a table: its face, its name and a few facts. */
export function CatCell({ cat, facts, isSmall = false, putsLabelsFirst = false, children }: CatCellProps) {
  return (
    <span className={styles.cell} data-small={isSmall || undefined} data-labels-first={putsLabelsFirst || undefined}>
      {!isSmall && <CatFace cat={cat} size={FACE_SIZE} />}
      <span className={styles.text}>
        <span className={styles.name}>{cat.name}</span>
        <span className={styles.facts}>
          <span>{facts.filter(Boolean).join(', ')}</span>
          {children}
        </span>
      </span>
    </span>
  );
}
