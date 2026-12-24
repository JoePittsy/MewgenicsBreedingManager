import { usePairedPc } from '../../state/pairedPc';
import { NOT_CONNECTED } from '../../state/pcOrders';
import { useIsPhone, useIsTouch } from '../../state/screen';
import { useSaveStore } from '../../state/saveStore';
import { InstallTip } from '../load/InstallTip';
import { LoadSave } from '../load/LoadSave';
import { Menu } from '../shared/Menu';
import { DataButton } from './DataButton';
import { PairedPc } from './PairedPc';
import { SavePicker } from './SavePicker';
import styles from './SaveStatus.module.css';

const FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const useSavedAt = () => FORMAT.format(useSaveStore((state) => state.open?.savedAt ?? 0));
const useIsLive = () => useSaveStore((state) => state.connection === 'live');
const useIsWaiting = () => useSaveStore((state) => state.connection === 'waiting');

/** The day in the game, and either whether the site is following along or when the save is from. */
function Day() {
  const day = useSaveStore((state) => state.open?.save.day);
  const savedAt = useSavedAt();
  const isLive = useIsLive();
  const isWaiting = useIsWaiting();
  const isTouch = useIsTouch();
  const lack = isWaiting ? NOT_CONNECTED : null;
  if (isTouch) {
    return (
      <span className={styles.saved}>
        <b>Day {day}</b>
        <span>{isLive ? 'Live' : (lack ?? savedAt)}</span>
      </span>
    );
  }
  return (
    <>
      <span className={styles.dot} data-live={isLive || undefined} />
      {isLive ? 'Live' : (lack ?? 'Not live')}, day {day}
    </>
  );
}

/** Says how current the cats on screen are. */
function Freshness() {
  const unreadable = useSaveStore((state) => state.open?.save.unreadable.length ?? 0);
  const problem = useSaveStore((state) => state.problem);
  return (
    <span className={styles.status} role="status">
      {problem ? <span data-tone="bad">{problem}</span> : <Day />}
      {unreadable > 0 && <span data-tone="warn">{unreadable} cats couldn&apos;t be read</span>}
    </span>
  );
}

/** The paired PC, and the ways to load a save unless that PC is already sending them. */
function SaveOptions() {
  const isPaired = usePairedPc((state) => state.pc !== null);
  const isFromPc = useSaveStore((state) => state.isFromPc);
  const isLive = useIsLive();
  return (
    <>
      {isPaired && <PairedPc />}
      {!isFromPc && (
        <>
          <h3>{isLive ? 'Load another save' : 'Load a newer save'}</h3>
          <LoadSave />
        </>
      )}
    </>
  );
}

/** Whether the site is following the game, and how to make it. */
export function SaveStatus() {
  const save = useSaveStore((state) => state.open);
  const savedAt = useSavedAt();
  const isFollowing = useSaveStore((state) => state.connection !== 'still');
  const isTouch = useIsTouch();
  const isPhone = useIsPhone();
  return (
    <>
      <Freshness />
      <Menu label={isFollowing ? 'Save' : 'Load save'} look={isFollowing ? 'plain' : 'primary'} closesOn={isTouch && save}>
        <div className={styles.panel}>
          <SavePicker />
          <p>Saved {savedAt}</p>
          <SaveOptions />
          <InstallTip />
          {isPhone && <DataButton />}
        </div>
      </Menu>
    </>
  );
}
