import type { Cat } from '../../core/model/cat';
import { selectCats } from '../../state/viewStore';
import { CatFace } from './CatFace';
import styles from './CatLink.module.css';

/** A cat's face and name. Clicking it opens the cat's details. */
export function CatLink({ cat, size = 36 }: { cat: Cat; size?: number }) {
  return (
    <button type="button" className={styles.link} data-gone={cat.status === 'gone' || undefined} onClick={() => selectCats([cat.key])}>
      <CatFace cat={cat} size={size} />
      <span>
        {cat.name}
        {cat.status === 'gone' && <small> gone</small>}
      </span>
    </button>
  );
}
