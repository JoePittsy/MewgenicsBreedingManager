import { type PairView, usePairsStore } from '../../state/pairsStore';
import { Button } from '../shared/Button';
import { CatFace } from '../shared/CatFace';
import inputs from '../shared/Input.module.css';
import { Menu } from '../shared/Menu';
import { Select } from '../shared/Select';
import toolbar from '../toolbar/Toolbar.module.css';
import styles from './PairsToolbar.module.css';
import { RiskSelect } from './RiskSelect';
import { RoomEffect, RoomSelect } from './RoomSelect';
import { usePairFocus } from './usePairs';

const VIEWS: Record<PairView, string> = { best: 'Best kittens', safest: 'Safest kittens', couples: 'Cats in love' };

const { setState } = usePairsStore;

/** Says whose partners are listed, and leads back to the whole house. */
function Focus() {
  const cat = usePairFocus();
  if (!cat) return null;
  return (
    <div className={styles.focus}>
      <CatFace cat={cat} size={40} />
      <h2>Partners for {cat.name}</h2>
      <Button onClick={() => setState({ focusKey: null })}>Show the whole house</Button>
    </div>
  );
}

function PairFilters() {
  const { search, maxRisk } = usePairsStore();
  return (
    <>
      <input
        type="search"
        className={`${inputs.input} ${toolbar.search}`}
        placeholder="Search cats and traits"
        aria-label="Search cats and traits"
        value={search}
        onChange={({ target }) => setState({ search: target.value })}
      />
      <RiskSelect value={maxRisk} onChange={(limit) => setState({ maxRisk: limit })} />
    </>
  );
}

function PairOptions() {
  const hidesTaken = usePairsStore((state) => state.hidesTaken);
  return (
    <Menu label="Options">
      <label>
        <input type="checkbox" checked={hidesTaken} onChange={() => setState({ hidesTaken: !hidesTaken })} />
        Hide cats that love another
      </label>
      <hr />
      <RoomSelect />
      <RoomEffect />
    </Menu>
  );
}

export function PairsToolbar({ count }: { count: string }) {
  const view = usePairsStore((state) => state.view);
  const isCouples = view === 'couples';
  return (
    <>
      {!isCouples && <Focus />}
      <div className={toolbar.toolbar}>
        <Select label="Show" options={VIEWS} value={view} onChange={(id) => setState({ view: id, sort: [] })} />
        {!isCouples && <PairFilters />}
        <span className={toolbar.count} role="status">
          {count}
        </span>
        {!isCouples && <PairOptions />}
      </div>
    </>
  );
}
