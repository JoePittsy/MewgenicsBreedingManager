import { type PairView, usePairsStore } from '../../state/pairsStore';
import { Button } from '../shared/Button';
import inputs from '../shared/Input.module.css';
import styles from '../toolbar/Toolbar.module.css';
import { RoomSelect } from './RoomSelect';

const VIEWS: Record<PairView, string> = { best: 'Best', safest: 'Safest', couples: 'In love' };
const RISK_LIMITS = [1, 0.5, 0.2, 0.1, 0.05];

const { setState } = usePairsStore;

function PairFilters() {
  const { search, maxRisk, hidesTaken } = usePairsStore();
  return (
    <>
      <RoomSelect />
      <select
        className={inputs.input}
        aria-label="Highest risk"
        value={maxRisk}
        onChange={({ target }) => setState({ maxRisk: Number(target.value) })}
      >
        {RISK_LIMITS.map((limit) => (
          <option key={limit} value={limit}>
            {limit === 1 ? 'Any risk' : `Risk up to ${limit * 100}%`}
          </option>
        ))}
      </select>
      <Button
        pressed={hidesTaken}
        title="Leave out cats that love a cat other than their partner"
        onClick={() => setState({ hidesTaken: !hidesTaken })}
      >
        Hide taken
      </Button>
      <input
        type="search"
        className={`${inputs.input} ${styles.search}`}
        placeholder="Search partners and their traits"
        aria-label="Search partners and their traits"
        value={search}
        onChange={({ target }) => setState({ search: target.value })}
      />
    </>
  );
}

export function PairsToolbar({ title, count }: { title: string; count: string }) {
  const view = usePairsStore((state) => state.view);
  return (
    <header className={styles.toolbar}>
      <h2>{title}</h2>
      <span className={styles.count}>{count}</span>
      {(Object.keys(VIEWS) as PairView[]).map((id) => (
        <Button key={id} pressed={view === id} onClick={() => setState({ view: id })}>
          {VIEWS[id]}
        </Button>
      ))}
      {view !== 'couples' && <PairFilters />}
    </header>
  );
}
