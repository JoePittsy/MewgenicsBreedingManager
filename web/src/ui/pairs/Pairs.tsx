import { useMemo, useState } from 'react';
import { findCouples } from '../../core/breeding/couples';
import type { SortRule } from '../../core/cats/sorting';
import type { Cat } from '../../core/model/cat';
import { useBreedingMarks } from '../../state/breedingMarks';
import { useBreedingConditions } from '../../state/breedingRoom';
import { usePairsStore } from '../../state/pairsStore';
import { useSaveStore } from '../../state/saveStore';
import layout from '../shared/Page.module.css';
import { COUPLE_COLUMNS } from './coupleColumns';
import { makePairContext, PAIR_COLUMNS } from './pairColumns';
import { catsOfPair, PairGrid } from './PairGrid';
import { PairsToolbar } from './PairsToolbar';
import { usePairs } from './usePairs';

const NO_CATS: ReadonlyMap<number, Cat> = new Map();

function PairList() {
  const pairs = usePairs();
  const conditions = useBreedingConditions();
  const marks = useBreedingMarks();
  const sort = usePairsStore((state) => state.sort);
  const context = useMemo(() => makePairContext(conditions, marks), [conditions, marks]);
  return (
    <>
      <PairsToolbar count={`${pairs.length.toLocaleString()} pairs`} />
      <div className={layout.framed}>
        <PairGrid
          label="Pairs"
          items={pairs}
          columns={PAIR_COLUMNS}
          context={context}
          catsOf={catsOfPair}
          sort={sort}
          onSort={(rules) => usePairsStore.setState({ sort: rules })}
          emptyText="No pairs to show. Close family, enemies, blocked cats and pairs the game turns down are left out."
        />
      </div>
    </>
  );
}

function CoupleList() {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const couples = useMemo(() => findCouples(catsByKey), [catsByKey]);
  const [sort, setSort] = useState<readonly SortRule[]>([]);
  return (
    <>
      <PairsToolbar count={`${couples.length} couples`} />
      <div className={layout.framed}>
        <PairGrid
          label="Cats in love"
          items={couples}
          columns={COUPLE_COLUMNS}
          context={null}
          catsOf={({ lover, loved }) => [lover, loved]}
          sort={sort}
          onSort={setSort}
          emptyText="No cat is in love yet."
        />
      </div>
    </>
  );
}

/** Finds the best cats to breed, for the whole house or for one cat. */
export function Pairs() {
  const isCouples = usePairsStore((state) => state.view === 'couples');
  return isCouples ? <CoupleList /> : <PairList />;
}
