import type { Cat } from '../../core/model/cat';
import { useSaveStore } from '../../state/saveStore';
import { selectCat } from '../../state/viewStore';
import styles from './DetailsPanel.module.css';

interface RelativesProps {
  title: string;
  keys: readonly (number | null)[];
}

function Relatives({ title, keys }: RelativesProps) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const cats = keys.map((key) => (key === null ? undefined : catsByKey?.get(key))).filter((cat) => cat !== undefined);
  if (cats.length === 0) return null;
  return (
    <div>
      <dt>{title}</dt>
      <dd className={styles.relatives}>
        {cats.map(({ key, name, status }) => (
          <button key={key} type="button" onClick={() => selectCat(key)}>
            {name}
            {status === 'gone' && <span className={styles.quiet}> (gone)</span>}
          </button>
        ))}
      </dd>
    </div>
  );
}

export function Family({ cat }: { cat: Cat }) {
  const isStray = cat.parents.every((parent) => parent === null);
  return (
    <section>
      <h3>Family</h3>
      {isStray && <p>A stray, with no known parents.</p>}
      <dl className={styles.facts}>
        <Relatives title="Parents" keys={[...new Set(cat.parents)]} />
        <Relatives title="Children" keys={cat.children} />
        <Relatives title="Loves" keys={[cat.loverKey]} />
        <Relatives title="Hates" keys={[cat.haterKey]} />
      </dl>
    </section>
  );
}
