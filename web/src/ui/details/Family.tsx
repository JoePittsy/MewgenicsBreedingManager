import type { Cat } from '../../core/model/cat';
import { CatLinks, useCatsByKey } from '../shared/CatLinks';
import styles from './Family.module.css';

function Relatives({ title, keys }: { title: string; keys: readonly (number | null | undefined)[] }) {
  const known = [...new Set(keys)].filter((key) => typeof key === 'number');
  if (useCatsByKey(known).length === 0) return null;
  return (
    <div className={styles.relatives}>
      <h4>{title}</h4>
      <CatLinks keys={known} />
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
