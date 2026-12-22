import type { Cat } from '../../core/model/cat';
import { useSaveStore } from '../../state/saveStore';
import { CatLink } from '../shared/CatLink';
import styles from './Family.module.css';

interface RelativesProps {
  title: string;
  keys: readonly (number | null | undefined)[];
}

function Relatives({ title, keys }: RelativesProps) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const cats = [...new Set(keys)].map((key) => catsByKey?.get(key ?? -1)).filter((cat) => cat !== undefined);
  if (cats.length === 0) return null;
  return (
    <div className={styles.relatives}>
      <h4>{title}</h4>
      <ul>
        {cats.map((cat) => (
          <li key={cat.key}>
            <CatLink cat={cat} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The cat's relatives and relationships. Each one opens that cat instead. */
export function Family({ cat }: { cat: Cat }) {
  return (
    <section>
      <h3>Family</h3>
      <Relatives title="Loves" keys={[cat.loverKey]} />
      <Relatives title="Hates" keys={[cat.haterKey]} />
      <Relatives title="Parents" keys={cat.parents} />
      <Relatives title="Children" keys={cat.children} />
      {cat.generation === 0 && <p className={styles.stray}>Parents unknown, as this cat is a stray.</p>}
    </section>
  );
}
