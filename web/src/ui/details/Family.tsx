import type { Cat } from '../../core/model/cat';
import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import styles from './DetailsPanel.module.css';

interface RelativesProps {
  title: string;
  keys: readonly (number | null | undefined)[];
}

function Relatives({ title, keys }: RelativesProps) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const cats = [...new Set(keys)].map((key) => catsByKey?.get(key ?? -1)).filter((cat) => cat !== undefined);
  if (cats.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={styles.relatives}>
        {cats.map(({ key, name, status }) => (
          <li key={key}>
            <button type="button" onClick={() => selectCats([key])}>
              {name}
            </button>
            {status === 'gone' && ' (gone)'}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The cat's relatives and relationships. Each name shows that cat instead. */
export function Family({ cat }: { cat: Cat }) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const grandparents = cat.parents.flatMap((key) => catsByKey?.get(key ?? -1)?.parents ?? []);
  const isStray = cat.parents.every((parent) => parent === null);
  return (
    <>
      <div>
        {isStray && (
          <section>
            <h3>Parents</h3>
            <p>None known, this cat is a stray.</p>
          </section>
        )}
        <Relatives title="Parents" keys={cat.parents} />
        <Relatives title="Grandparents" keys={grandparents} />
        <Relatives title="Children" keys={cat.children} />
      </div>
      <div>
        <Relatives title="Loves" keys={[cat.loverKey]} />
        <Relatives title="Hates" keys={[cat.haterKey]} />
      </div>
    </>
  );
}
