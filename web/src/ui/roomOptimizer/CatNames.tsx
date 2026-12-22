import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import styles from './CatNames.module.css';

interface CatNamesProps {
  /** Keys of the cats. */
  cats: readonly number[];
  /** Cats to point out. */
  isNew?(key: number): boolean;
}

/** Cats by name. Clicking one opens it in the details panel. */
export function CatNames({ cats, isNew }: CatNamesProps) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const known = cats.flatMap((key) => catsByKey?.get(key) ?? []);
  return (
    <span className={styles.names}>
      {[...known]
        .sort((x, y) => x.name.localeCompare(y.name))
        .map(({ key, name }) => (
          <button key={key} type="button" data-new={isNew?.(key) || undefined} onClick={() => selectCats([key])}>
            {name}
          </button>
        ))}
    </span>
  );
}
