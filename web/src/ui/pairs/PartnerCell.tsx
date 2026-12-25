import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';
import styles from '../marks/Labels.module.css';
import { CatCell } from '../table/CatCell';
import { loveNote } from './pairNotes';

interface PartnerCellProps {
  cat: Cat;
  partner: Cat;
  isMustBreed: boolean;
}

/** One of the cats in a pair: where it lives, and what else matters before putting the two together. */
export function PartnerCell({ cat, partner, isMustBreed }: PartnerCellProps) {
  const love = loveNote(cat, partner);
  return (
    <CatCell cat={cat} facts={[GENDER_NAMES[cat.gender], cat.isKitten ? 'kitten' : '', placeOf(cat)]} putsLabelsFirst>
      {isMustBreed && (
        <span className={styles.label} data-mark="mustBreed">
          Must breed
        </span>
      )}
      {love && (
        <span className={styles.label} data-mark={love.isTaken ? 'blocked' : undefined} title={love.hint}>
          {love.text}
        </span>
      )}
    </CatCell>
  );
}
