import { useEffect, useMemo, useRef } from 'react';
import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import { findAncestors, findDescendants } from '../../core/family/relatives';
import type { Cat } from '../../core/model/cat';
import { useSaveStore } from '../../state/saveStore';
import { useIsPhone } from '../../state/screen';
import { useFocusedCat } from '../../state/selectedCats';
import { selectCats, showInRoster, showPage } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { CatPicture } from '../shared/CatPicture';
import styles from './FamilyTree.module.css';

const ANCESTOR_NAMES = ['Parents', 'Grandparents', 'Great-grandparents'];
const DESCENDANT_NAMES = ['Children', 'Grandchildren'];

const NO_CATS: ReadonlyMap<number, Cat> = new Map();

function CatBox({ cat, isCurrent = false }: { cat: Cat; isCurrent?: boolean }) {
  // There is no room for the cat's details beside the tree on a phone.
  const leadsToDetails = useIsPhone() && isCurrent;
  const origin = cat.generation === 0 ? 'stray' : `generation ${cat.generation}`;
  return (
    <button
      type="button"
      className={styles.cat}
      aria-current={isCurrent}
      data-gone={cat.status === 'gone' || undefined}
      onClick={() => (leadsToDetails ? showInRoster : selectCats)([cat.key])}
    >
      <CatPicture cat={cat} size={isCurrent ? 120 : 80} isFramed />
      <b>{cat.name}</b>
      <span>
        {GENDER_NAMES[cat.gender]}, {origin}
      </span>
      <span>{placeOf(cat)}</span>
      {leadsToDetails && <span className={styles.more}>Show details</span>}
    </button>
  );
}

function Generation({ name, cats }: { name: string; cats: readonly Cat[] }) {
  return (
    <section>
      <h2>
        {name} <small>{cats.length}</small>
      </h2>
      <div className={styles.cats}>
        {cats.map((cat) => (
          <CatBox key={cat.key} cat={cat} />
        ))}
      </div>
    </section>
  );
}

/** The cat's ancestors above it, oldest first, and its descendants below. */
function Tree({ cat }: { cat: Cat }) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const ancestors = useMemo(() => findAncestors(cat, catsByKey), [cat, catsByKey]);
  const descendants = useMemo(() => findDescendants(cat, catsByKey), [cat, catsByKey]);
  const current = useRef<HTMLElement>(null);
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up function.
    void current.current?.scrollIntoView({ block: 'center' });
  }, [cat.key]);
  return (
    <div className={styles.tree}>
      {ancestors
        .map((cats, i) => <Generation key={i} name={ANCESTOR_NAMES[i] ?? `${i + 1} generations back`} cats={cats} />)
        .reverse()}
      {ancestors.length === 0 && <p>No known parents. This cat is a stray.</p>}
      <section ref={current}>
        <CatBox cat={cat} isCurrent />
      </section>
      {descendants.map((cats, i) => (
        <Generation key={i} name={DESCENDANT_NAMES[i] ?? ''} cats={cats} />
      ))}
      {descendants.length === 0 && <p>No kittens yet.</p>}
    </div>
  );
}

/** Shows where a cat came from. Choosing a relative moves on to that cat's own tree. */
export function FamilyTree() {
  const cat = useFocusedCat();
  if (cat) return <Tree cat={cat} />;
  return (
    <div className={styles.empty}>
      <p>Pick a cat in the list, then Family tree, to see its family.</p>
      <Button look="primary" onClick={() => showPage('roster')}>
        Go to the list
      </Button>
    </div>
  );
}
