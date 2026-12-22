import { uploadSource } from '../../live/saveSource';
import { connect } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import { CopyPathButton } from '../shared/CopyPathButton';
import { FilePicker } from '../shared/FilePicker';
import { Menu } from '../shared/Menu';
import { SavePicker } from './SavePicker';
import styles from './SaveStatus.module.css';

const FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Says how current the cats on screen are. */
function Freshness() {
  const day = useSaveStore((state) => state.open?.save.day);
  const unreadable = useSaveStore((state) => state.open?.save.unreadable.length ?? 0);
  const isLive = useSaveStore((state) => state.connection === 'live');
  const problem = useSaveStore((state) => state.problem);
  return (
    <span className={styles.status} role="status">
      {problem ? (
        <span data-tone="bad">{problem}</span>
      ) : (
        <>
          <span className={styles.dot} data-live={isLive || undefined} />
          {isLive ? 'Following your game' : 'Not live'}, day {day}
        </>
      )}
      {unreadable > 0 && <span data-tone="warn">{unreadable} cats could not be read</span>}
    </span>
  );
}

/** Whether the site is following the game, and how to make it. */
export function SaveStatus() {
  const savedAt = useSaveStore((state) => state.open?.savedAt ?? 0);
  const isLive = useSaveStore((state) => state.connection === 'live');
  return (
    <>
      <Freshness />
      <Menu label={isLive ? 'Save' : 'Go live'} look={isLive ? 'plain' : 'primary'}>
        <div className={styles.panel}>
          <SavePicker />
          <p>Saved {FORMAT.format(savedAt)}.</p>
          <h3>{isLive ? 'Follow another save' : 'Follow your game'}</h3>
          <p>Drag your save folder onto this page. Your cats then update each time the game saves.</p>
          <CopyPathButton look={isLive ? 'plain' : 'primary'} />
          <h3>Or look at a save once</h3>
          <FilePicker label="Choose save file" accept=".sav" onPick={(file) => connect(uploadSource(file))} />
        </div>
      </Menu>
    </>
  );
}
