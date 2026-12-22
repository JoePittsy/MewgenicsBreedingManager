import { useState } from 'react';
import { useSaveStore } from '../../state/saveStore';
import { useViewStore } from '../../state/viewStore';
import { DataDialog } from '../dialogs/DataDialog';
import { Button } from '../shared/Button';
import { ColumnMenu } from './ColumnMenu';
import styles from './Header.module.css';
import { LiveStatus } from './LiveStatus';
import { SavePicker } from './SavePicker';

export function Header() {
  const day = useSaveStore((state) => state.open?.save.day);
  const search = useViewStore((state) => state.search);
  const [isDataOpen, setIsDataOpen] = useState(false);
  return (
    <header className={styles.header}>
      <SavePicker />
      <span>Day {day}</span>
      <LiveStatus />
      <input
        type="search"
        className={styles.search}
        placeholder="Search names, abilities and mutations"
        aria-label="Search cats"
        value={search}
        onChange={({ target }) => useViewStore.setState({ search: target.value })}
      />
      <ColumnMenu />
      <Button icon="data" onClick={() => setIsDataOpen(true)}>
        Your data
      </Button>
      {isDataOpen && <DataDialog onClose={() => setIsDataOpen(false)} />}
    </header>
  );
}
