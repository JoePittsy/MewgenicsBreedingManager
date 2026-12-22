import { roomName } from '../../core/cats/labels';
import type { LikelyPair, PlannedRoom } from '../../core/planning/rooms/planRooms';
import { useSaveStore } from '../../state/saveStore';
import { selectCats } from '../../state/viewStore';
import { percent, riskTone } from '../shared/format';
import tables from '../shared/Table.module.css';
import { CatNames } from '../shared/CatNames';
import styles from './RoomSection.module.css';
import { USE_NAMES } from './roomUseNames';

/** The rest are too unlikely to plan for. */
const MOST_PAIRS = 5;

function PairRow({ pair: { a, b, chance, risk, isWanted } }: { pair: LikelyPair }) {
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const [first, second] = [catsByKey?.get(a), catsByKey?.get(b)];
  if (!first || !second) return null;
  return (
    <tr onClick={() => selectCats([a, b])}>
      <td>
        <button type="button" onClick={() => selectCats([a, b])}>
          {first.name} and {second.name}
        </button>
      </td>
      <td>{percent(chance)}</td>
      <td data-tone={riskTone(risk)}>{percent(risk)}</td>
      <td data-tone="warn">{!isWanted && 'Not a pair you want'}</td>
    </tr>
  );
}

function PairTable({ pairs }: { pairs: readonly LikelyPair[] }) {
  return (
    <table className={`${tables.table} ${tables.selectable}`}>
      <thead>
        <tr>
          <th>Likely pairs</th>
          <th title="Chance of kittens tonight, with every other cat in the room">Tonight</th>
          <th title="Chance that a kitten is born with a disorder or defect of its own">Risk</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {pairs.slice(0, MOST_PAIRS).map((pair) => (
          <PairRow key={`${pair.a} ${pair.b}`} pair={pair} />
        ))}
      </tbody>
    </table>
  );
}

/** One room as it would be, with the cats that move in pointed out. */
export function RoomSection({ room }: { room: PlannedRoom }) {
  const { id, use, cats, comfort, stimulation, pairs, outlook } = room;
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  return (
    <section className={styles.room} aria-label={roomName(id)}>
      <header>
        <h2>{roomName(id)}</h2>
        <span>
          {use === 'spare' ? 'Other cats' : `${USE_NAMES[use]} kittens`}. {cats.length === 1 ? '1 cat' : `${cats.length} cats`}, comfort {comfort}, stimulation{' '}
          {stimulation}, {outlook.wanted.toFixed(1)} kittens a night
        </span>
      </header>
      <CatNames cats={cats} isNew={(key) => catsByKey?.get(key)?.room !== id} />
      {pairs.length > 0 && <PairTable pairs={pairs} />}
    </section>
  );
}
