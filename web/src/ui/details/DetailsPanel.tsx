import type { Cat } from '../../core/model/cat';
import { traitsOf } from '../../core/cats/traits';
import { useSelectedCats } from '../../state/selectedCats';
import styles from './DetailsPanel.module.css';
import { Family } from './Family';
import { Identity } from './Identity';
import { Traits } from './Traits';

function CatDetails({ cat }: { cat: Cat }) {
  const { abilities, passives, disorders, mutations, defects } = traitsOf(cat);
  return (
    <>
      <Identity cat={cat} />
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

/** Everything known about the selected cat, along the bottom of the page. */
export function DetailsPanel() {
  const cats = useSelectedCats();
  const [first] = cats;
  if (!first) return null;
  return (
    <aside className={styles.panel} aria-label="Details">
      {cats.length === 1 ? <CatDetails cat={first} /> : <p>{cats.length} cats selected.</p>}
    </aside>
  );
}
