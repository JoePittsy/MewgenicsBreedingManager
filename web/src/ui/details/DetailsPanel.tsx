import type { Cat } from '../../core/model/cat';
import { displayName, abilityName, passiveName } from '../../core/cats/displayNames';
import { labelMutations } from '../../core/mutations/labels';
import { useSelectedCats } from '../../state/selectedCats';
import { Chips } from '../shared/Chips';
import styles from './DetailsPanel.module.css';
import { Family } from './Family';
import { Identity } from './Identity';

function CatDetails({ cat }: { cat: Cat }) {
  return (
    <>
      <Identity cat={cat} />
      <div>
        <Chips title="Abilities" names={cat.abilities.map(abilityName)} />
        <Chips title="Passives" names={cat.passives.map((id, i) => passiveName(id, cat.passiveTiers[i] ?? 1))} />
        <Chips title="Disorders" names={cat.disorders.map(displayName)} isBad />
      </div>
      <div>
        <Chips title="Mutations" names={labelMutations(cat.mutations)} />
        <Chips title="Birth defects" names={labelMutations(cat.defects)} isBad />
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
