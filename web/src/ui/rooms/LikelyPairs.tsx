import type { LikelyPair } from '../../core/planning/rooms/planRooms';
import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import { CatFace } from '../shared/CatFace';
import { percent, riskTone } from '../shared/format';
import styles from './LikelyPairs.module.css';

/** The rest are too unlikely to plan for. */
const MOST_PAIRS = 5;

function PairItem({ pair: { a, b, chance, risk, isWanted } }: { pair: LikelyPair }) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const [first, second] = [catsByKey?.get(a), catsByKey?.get(b)];
  if (!first || !second) return null;
  return (
    <li>
      <button type="button" onClick={() => selectCats([a, b])}>
        <CatFace cat={first} size={34} />
        <CatFace cat={second} size={34} />
        <span className={styles.names}>
          <b>
            {first.name} and {second.name}
          </b>
          <span>
            {percent(chance)} tonight, <span data-tone={riskTone(risk)}>{percent(risk)} risk of a defect</span>
            {!isWanted && <span data-tone="warn">, not a pair you want</span>}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Who is most likely to have kittens in a room, with every other cat in it. */
export function LikelyPairs({ pairs }: { pairs: readonly LikelyPair[] }) {
  return (
    <ul className={styles.pairs} aria-label="Likely pairs">
      {pairs.slice(0, MOST_PAIRS).map((pair) => (
        <PairItem key={`${pair.a} ${pair.b}`} pair={pair} />
      ))}
    </ul>
  );
}
