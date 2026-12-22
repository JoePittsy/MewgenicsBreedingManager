import { type PairView, usePairsStore } from '../../state/pairsStore';
import { Button } from '../shared/Button';
import inputs from '../shared/Input.module.css';
import styles from '../toolbar/Toolbar.module.css';
import { RiskSelect } from './RiskSelect';
import { RoomSelect } from './RoomSelect';

const VIEWS: Record<PairView, string> = { best: 'Best', safest: 'Safest', couples: 'In love' };

const { setState } = usePairsStore;

function PairFilters() {
  const { search, maxRisk, hidesTaken } = usePairsStore();
  return (
    <>
      <RoomSelect />
      <RiskSelect value={maxRisk} onChange={(limit) => setState({ maxRisk: limit })} />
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
