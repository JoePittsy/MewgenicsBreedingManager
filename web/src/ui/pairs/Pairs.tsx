import { useMemo } from 'react';
import { findCouples } from '../../core/breeding/couples';
import type { Cat } from '../../core/model/cat';
import { findPartners, usePairsStore } from '../../state/pairsStore';
import { useSaveStore } from '../../state/saveStore';
import { CatPicker } from '../catPicker/CatPicker';
import { DetailsPanel } from '../details/DetailsPanel';
import { Button } from '../shared/Button';
import layout from '../shared/Page.module.css';
import { CoupleTable } from './CoupleTable';
import { describePairCount, PairTable } from './PairTable';
import { PairsToolbar } from './PairsToolbar';
import { usePairFocus, usePairs } from './usePairs';

const NO_CATS: ReadonlyMap<number, Cat> = new Map();

function PairList() {
  const focus = usePairFocus();
  const pairs = usePairs();
  return (
    <>
      <PairsToolbar title={focus ? `Partners for ${focus.name}` : 'Breeding pairs'} count={describePairCount(pairs.length)} />
      <div className={layout.scroller}>
        {pairs.length > 0 && <PairTable pairs={pairs} showsPartnerOnly={focus !== null} />}
        {pairs.length === 0 && (
          <p className={layout.empty}>
            No pairs to show. Close family, enemies, blocked cats and pairs the game turns down are left out.
          </p>
        )}
      </div>
    </>
  );
}

function CoupleList() {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey ?? NO_CATS);
  const couples = useMemo(() => findCouples(catsByKey), [catsByKey]);
  return (
    <>
      <PairsToolbar title="Cats in love" count={`${couples.length} couples`} />
      <div className={layout.scroller}>
        {couples.length > 0 ? <CoupleTable couples={couples} /> : <p className={layout.empty}>No cat is in love yet.</p>}
      </div>
    </>
  );
}

/** Finds the best cats to breed, for the whole house or for one cat. */
export function Pairs() {
  const focus = usePairFocus();
  const isCouples = usePairsStore((state) => state.view === 'couples');
  return (
    <div className={layout.columns}>
      <CatPicker chosen={focus} onChoose={({ key }) => findPartners(key)}>
        <Button pressed={focus === null} onClick={() => usePairsStore.setState({ focusKey: null })}>
          Whole house
        </Button>
      </CatPicker>
      <div className={layout.column}>
        {isCouples ? <CoupleList /> : <PairList />}
        <DetailsPanel />
      </div>
    </div>
  );
}
