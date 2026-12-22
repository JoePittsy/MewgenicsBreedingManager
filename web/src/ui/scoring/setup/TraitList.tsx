import { type ReactNode, useState } from 'react';
import { TRAIT_KINDS, type TraitCount, type TraitKind } from '../../../core/scoring/catTraits';
import { useHouseTraits } from '../../../state/scores';
import { Button } from '../../shared/Button';
import inputs from '../../shared/Input.module.css';
import { Select } from '../../shared/Select';
import styles from './Setup.module.css';
import { KIND_NAMES } from './traitNames';

interface TraitListProps {
  /** Whether the player has already decided on a trait. */
  isDone(trait: TraitCount): boolean;
  /** What to set for each trait. */
  children(trait: TraitCount): ReactNode;
}

function matches({ name, effect }: TraitCount, search: string): boolean {
  return `${name} ${effect}`.toLowerCase().includes(search.trim().toLowerCase());
}

/** The traits of the cats in the house, one kind at a time, with something to set for each. */
export function TraitList({ isDone, children }: TraitListProps) {
  const [kind, setKind] = useState<TraitKind>('ability');
  const [search, setSearch] = useState('');
  const [hidesDone, setHidesDone] = useState(false);
  const traits = useHouseTraits();
  const countOf = (id: TraitKind) => traits.filter((trait) => trait.kind === id).length;
  const names = Object.fromEntries(TRAIT_KINDS.map((id) => [id, `${KIND_NAMES[id]} (${countOf(id)})`]));
  // A search looks through every kind, as the player may not know which one it is.
  const shown = traits.filter(
    (trait) => (search ? matches(trait, search) : trait.kind === kind) && !(hidesDone && isDone(trait)),
  );
  return (
    <>
      <div className={styles.traitTools}>
        <Select<TraitKind>
          label="Kind of trait"
          hidesLabel
          options={names as Record<TraitKind, string>}
          value={kind}
          onChange={setKind}
        />
        <Button pressed={hidesDone} title="Hide the ones already set" onClick={() => setHidesDone(!hidesDone)}>
          Not set
        </Button>
        <input
          type="search"
          className={inputs.input}
          placeholder="Search all traits"
          aria-label="Search all traits"
          value={search}
          onChange={({ target }) => setSearch(target.value)}
        />
      </div>
      <ul className={styles.traits}>
        {shown.map((trait) => (
          <li key={trait.key}>
            <span>
              <b>{trait.name}</b> {trait.count} {trait.count === 1 ? 'cat' : 'cats'}
            </span>
            {children(trait)}
            {trait.effect && <p>{trait.effect}</p>}
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className={styles.hint}>Nothing to show.</p>}
    </>
  );
}
