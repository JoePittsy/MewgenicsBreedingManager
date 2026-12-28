import type { Cat } from '../../core/model/cat';
import { useSaveStore } from '../../state/saveStore';
import { CatLink } from './CatLink';
import styles from './CatLink.module.css';

const NO_CATS: ReadonlyMap<number, Cat> = new Map();

/** Looks up cats by their keys, and leaves out those that the save knows nothing about. */
export function useCatsByKey(keys: readonly number[]): readonly Cat[] {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  return keys.flatMap((key) => catsByKey.get(key) ?? []);
}

/** Faces and names of several cats. */
export function CatLinks({ keys, size }: { keys: readonly number[]; size?: number }) {
  return (
    <ul className={styles.links}>
      {useCatsByKey(keys).map((cat) => (
        <li key={cat.key}>
          <CatLink cat={cat} size={size} />
        </li>
      ))}
    </ul>
  );
}
