import type { ReactNode } from 'react';
import type { Cat } from '../../core/model/cat';
import { traitsOf } from '../../core/cats/traits';
import { useSelectedCats } from '../../state/selectedCats';
import { CatPicture } from '../shared/CatPicture';
import styles from './DetailsPanel.module.css';
import { Family } from './Family';
import { Identity } from './Identity';
import { PairDetails } from './PairDetails';
import { Traits } from './Traits';

const PICTURE_SIZE = 150;

interface CatDetailsProps {
  cat: Cat;
  children: ReactNode;
}

function CatDetails({ cat, children }: CatDetailsProps) {
  const { abilities, passives, disorders, mutations, defects } = traitsOf(cat);
  return (
    <>
      <CatPicture cat={cat} size={PICTURE_SIZE} />
      <Identity cat={cat} />
      {children}
      <div className={styles.traits}>
        <Traits title="Abilities" traits={abilities} />
        <Traits title="Passives" traits={passives} />
        <Traits title="Disorders" traits={disorders} isBad />
      </div>
      <div className={styles.traits}>
        <Traits title="Mutations" traits={mutations} />
        <Traits title="Birth defects" traits={defects} isBad />
      </div>
      <Family cat={cat} />
    </>
  );
}

/**
 * Everything known about the selected cat, or how two selected cats would do as parents. A page can add something of
 * its own about a single cat.
 */
export function DetailsPanel({ children }: { children?: ReactNode }) {
  const cats = useSelectedCats();
  const [first, second] = cats;
  if (!first) return null;
  return (
    <aside className={styles.panel} aria-label="Details">
      {!second && <CatDetails cat={first}>{children}</CatDetails>}
      {second && cats.length === 2 && <PairDetails a={first} b={second} />}
      {cats.length > 2 && <p>{cats.length} cats selected. Select two to see what their kittens would be like.</p>}
    </aside>
  );
}
