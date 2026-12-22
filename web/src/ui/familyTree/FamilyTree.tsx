import { useEffect, useMemo, useRef } from 'react';
import { GENDER_LETTERS, roomName, STATUS_NAMES } from '../../core/cats/labels';
import { findAncestors, findDescendants } from '../../core/family/relatives';
import type { Cat } from '../../core/model/cat';
import { useGrader } from '../../state/grader';
import { useSaveStore } from '../../state/saveStore';
import { useFocusedCat } from '../../state/selectedCats';
import { selectCats } from '../../state/viewStore';
import { CatPicker } from '../catPicker/CatPicker';
import { DetailsPanel } from '../details/DetailsPanel';
import { CatPicture } from '../shared/CatPicture';
import layout from '../shared/Page.module.css';
import styles from './FamilyTree.module.css';

const ANCESTOR_NAMES = ['Parents', 'Grandparents', 'Great-grandparents'];
const DESCENDANT_NAMES = ['Children', 'Grandchildren'];

const NO_CATS: ReadonlyMap<number, Cat> = new Map();

function CatBox({ cat, isCurrent = false }: { cat: Cat; isCurrent?: boolean }) {
  const grader = useGrader();
  const place = cat.status === 'house' ? roomName(cat.room) : STATUS_NAMES[cat.status];
  const origin = cat.generation === 0 ? 'stray' : `generation ${cat.generation}`;
  return (
    <button
      type="button"
      className={styles.cat}
      aria-current={isCurrent}
      data-gone={cat.status === 'gone' || undefined}
      onClick={() => selectCats([cat.key])}
    >
      <CatPicture cat={cat} size={isCurrent ? 110 : 72} />
      <span className={styles.name} data-tone={grader.isExceptional(cat) ? 'exceptional' : undefined}>
        {cat.name}
      </span>{' '}
      {GENDER_LETTERS[cat.gender]}
      <span className={styles.facts}>
        {place}, {origin}
      </span>
    </button>
  );
}

function Generation({ name, cats }: { name: string; cats: readonly Cat[] }) {
  return (
    <section>
      <h3>
        {name} ({cats.length})
      </h3>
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

/** Shows where a cat came from. Clicking a relative moves on to that cat's own tree. */
export function FamilyTree() {
  const cat = useFocusedCat();
  return (
    <div className={layout.columns}>
      <CatPicker chosen={cat} onChoose={({ key }) => selectCats([key])} canShowGone />
      <div className={layout.column}>
        <div className={layout.scroller}>
          {cat ? <Tree cat={cat} /> : <p className={layout.empty}>Choose a cat to see its family.</p>}
        </div>
        {cat && <DetailsPanel />}
      </div>
    </div>
  );
}
