import { useState } from 'react';
import { useSaveStore } from '../../state/saveStore';
import { useFilterCounts } from '../../state/visibleCats';
import type { GroupId } from '../../core/cats/filters';
import { DataDialog } from '../dialogs/DataDialog';
import { Button } from '../shared/Button';
import { SavePicker } from './SavePicker';
import styles from './StatusBar.module.css';

const FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const GROUPS: readonly GroupId[] = ['alive', 'away', 'gone'];

/** Says how current the cats on screen are. */
function Freshness() {
  const savedAt = useSaveStore((state) => state.open?.savedAt ?? 0);
  const isLive = useSaveStore((state) => state.connection === 'live');
  const problem = useSaveStore((state) => state.problem);
  if (problem) {
    return (
      <span role="status" data-tone="bad">
        {problem}
      </span>
    );
  }
  return (
    <span role="status">
      <span data-tone={isLive ? 'good' : 'quiet'}>{isLive ? 'Live' : 'Not live'}</span>, saved {FORMAT.format(savedAt)}
    </span>
  );
}

export function StatusBar() {
  const day = useSaveStore((state) => state.open?.save.day);
  const unreadable = useSaveStore((state) => state.open?.save.unreadable.length ?? 0);
  const counts = useFilterCounts(GROUPS);
  const [isDataOpen, setIsDataOpen] = useState(false);
  const [alive = 0, away = 0, gone = 0] = GROUPS.map((group) => counts.get(group));
  return (
    <footer className={styles.bar}>
      <SavePicker />
      <span>Day {day}</span>
      <Freshness />
      {unreadable > 0 && <span data-tone="warn">{unreadable} cats could not be read</span>}
      <span className={styles.totals}>
        House {alive - away}, away {away}, gone {gone}
      </span>
      <Button onClick={() => setIsDataOpen(true)}>Your data</Button>
      {isDataOpen && <DataDialog onClose={() => setIsDataOpen(false)} />}
    </footer>
  );
}
