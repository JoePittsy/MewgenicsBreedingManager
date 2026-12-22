import { useSelectedCats } from '../../state/selectedCats';
import { clearSelection, useViewStore } from '../../state/viewStore';
import { FocusedScore } from '../scoring/ScoreReasons';
import { CatDetails } from './CatDetails';
import styles from './Details.module.css';
import { GroupDetails } from './GroupDetails';
import { PairDetails } from './PairDetails';

/** Everything about the selected cat, or how two selected cats would do as parents. */
export function DetailsDrawer() {
  const cats = useSelectedCats();
  const isScoring = useViewStore((state) => state.page === 'scoring');
  const [first, second] = cats;
  if (!first) return null;
  return (
    <aside key={cats.map(({ key }) => key).join()} className={styles.drawer} aria-label="Details">
      <button type="button" className={styles.close} aria-label="Close" onClick={clearSelection}>
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </button>
      {!second && <CatDetails cat={first}>{isScoring && <FocusedScore cat={first} />}</CatDetails>}
      {second && cats.length === 2 && <PairDetails a={first} b={second} />}
      {cats.length > 2 && <GroupDetails cats={cats} />}
    </aside>
  );
}
