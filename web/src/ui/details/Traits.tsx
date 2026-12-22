import { abilityName, displayName, passiveName } from '../../core/cats/displayNames';
import type { Cat } from '../../core/model/cat';
import { labelMutations } from '../../core/mutations/labels';
import styles from './DetailsPanel.module.css';

interface TraitListProps {
  title: string;
  names: readonly string[];
  isBad?: boolean;
}

function TraitList({ title, names, isBad }: TraitListProps) {
  if (names.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={isBad ? styles.badTraits : styles.traits}>
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </section>
  );
}

export function Traits({ cat }: { cat: Cat }) {
  return (
    <>
      <TraitList title="Abilities" names={cat.abilities.map(abilityName)} />
      <TraitList title="Passives" names={cat.passives.map((id, i) => passiveName(id, cat.passiveTiers[i] ?? 1))} />
      <TraitList title="Disorders" names={cat.disorders.map(displayName)} isBad />
      <TraitList title="Mutations" names={labelMutations(cat.mutations)} />
      <TraitList title="Birth defects" names={labelMutations(cat.defects)} isBad />
    </>
  );
}
