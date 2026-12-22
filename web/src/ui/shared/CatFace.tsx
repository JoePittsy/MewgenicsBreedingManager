import type { Cat } from '../../core/model/cat';
import styles from './CatFace.module.css';
import { CatPicture } from './CatPicture';

/** How much bigger the whole cat is than its face. */
const ZOOM = 1.5;

/** A small square with a cat's face, for lists. `size` is its width and height. */
export function CatFace({ cat, size }: { cat: Cat; size: number }) {
  return (
    <span className={styles.face} style={{ width: size, height: size }}>
      <CatPicture cat={cat} size={Math.round(size * ZOOM)} />
    </span>
  );
}
