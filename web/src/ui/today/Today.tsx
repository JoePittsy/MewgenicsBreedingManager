import { useMemo } from 'react';
import { capitalised } from '../../core/text';
import { findNewestCats } from '../../core/today/newestCats';
import { useSaveStore } from '../../state/saveStore';
import { useCats } from '../../state/visibleCats';
import { inWords } from '../shared/format';
import { SplitPage } from '../shared/SplitPage';
import { AdventureTask, DonateTask, PartyTask } from './CatTasks';
import { KittenCard } from './KittenCard';
import { MoveTask, PairTask } from './PlanTasks';
import styles from './Today.module.css';

/** How many cats to show when no kittens were born. */
const MOST_YOUNGEST = 6;

function titleOf(count: number, isNew: boolean): string {
  if (!isNew) return 'No kittens were born last night';
  return `${capitalised(inWords(count))} ${count === 1 ? 'kitten was' : 'kittens were'} born last night`;
}

function WorthDoing() {
  const adventure = useSaveStore((state) => state.open?.save.adventure);
  return (
    <>
      <h2>Worth doing today</h2>
      <ul className={styles.tasks}>
        {adventure && <PartyTask adventure={adventure} />}
        <MoveTask />
        <DonateTask />
        <AdventureTask />
        <PairTask />
      </ul>
    </>
  );
}

/** What changed since the last time the player looked, and what to do about it. */
export function Today() {
  const cats = useCats();
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const newest = useMemo(() => findNewestCats(cats, today, MOST_YOUNGEST), [cats, today]);
  const housed = cats.filter(({ status }) => status !== 'gone').length;
  return (
    <SplitPage side={<WorthDoing />} sideLabel="Worth doing today">
      <header>
        <h1>{titleOf(newest.cats.length, newest.isNew)}</h1>
        <p data-tone="quiet">
          You have {housed} {housed === 1 ? 'cat' : 'cats'}. {!newest.isNew && 'These are the youngest. '}
          Pick a cat to see everything about it.
        </p>
      </header>
      <ul className={styles.kittens}>
        {newest.cats.map((cat) => (
          <KittenCard key={cat.key} cat={cat} />
        ))}
      </ul>
    </SplitPage>
  );
}
