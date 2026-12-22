import { useMemo } from 'react';
import type { GoalId } from '../../core/planning/goals';
import type { Cat } from '../../core/model/cat';
import { describeTraitKey, ratedTraitsOf } from '../../core/scoring/catTraits';
import { setWish, useGoals } from '../../state/goals';
import { selectCats } from '../../state/viewStore';
import { useCats } from '../../state/visibleCats';
import { Button } from '../shared/Button';
import styles from './WishTable.module.css';
import { WishSelect } from './WishSelect';

/** More names would push the pairs off the page. */
const MOST_NAMES = 6;

function Carriers({ cats }: { cats: readonly Cat[] }) {
  if (cats.length === 0) return <span data-tone="warn">No cat has it</span>;
  const others = cats.length - MOST_NAMES;
  return (
    <>
      {cats.slice(0, MOST_NAMES).map(({ key, name }) => (
        <button key={key} type="button" onClick={() => selectCats([key])}>
          {name}
        </button>
      ))}
      {others > 0 && <span>and {others} more</span>}
    </>
  );
}

interface WishRowProps {
  goalId: GoalId;
  traitKey: string;
  carriers: readonly Cat[];
}

function WishRow({ goalId, traitKey, carriers }: WishRowProps) {
  const { name, effect } = describeTraitKey(traitKey);
  return (
    <li>
      <b title={effect}>{name}</b>
      <WishSelect goalId={goalId} trait={{ key: traitKey, name }} />
      <span className={styles.carriers}>
        <Carriers cats={carriers} />
      </span>
      <Button aria-label={`Remove ${name}`} onClick={() => setWish(goalId, traitKey, 0)}>
        Remove
      </Button>
    </li>
  );
}

/** The traits picked for a goal, strongest wish first, and the living cats that have each one. */
export function WishTable({ goalId }: { goalId: GoalId }) {
  const { wishes } = useGoals()[goalId];
  const cats = useCats();
  const rows = useMemo(() => {
    const living = cats.filter((cat) => cat.status !== 'gone');
    return Object.entries(wishes)
      .sort((x, y) => y[1] - x[1])
      .map(([key]) => ({ key, carriers: living.filter((cat) => ratedTraitsOf(cat).some((trait) => trait.key === key)) }));
  }, [cats, wishes]);
  if (rows.length === 0) return null;
  return (
    <ul className={styles.wishes} aria-label="Picked traits">
      {rows.map(({ key, carriers }) => (
        <WishRow key={key} goalId={goalId} traitKey={key} carriers={carriers} />
      ))}
    </ul>
  );
}
