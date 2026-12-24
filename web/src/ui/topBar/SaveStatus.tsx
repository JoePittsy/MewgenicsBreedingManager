import { usePairedPc } from '../../state/pairedPc';
import { RELAY } from '../../state/saveActions';
import { useIsPhone, useIsTouch } from '../../state/screen';
import { useSaveStore } from '../../state/saveStore';
import { InstallTip } from '../shared/InstallTip';
import { LiveSteps } from '../shared/LiveSteps';
import { Menu } from '../shared/Menu';
import { PairSteps } from '../shared/PairSteps';
import { SaveFilePicker } from '../shared/SaveFilePicker';
import { SteamSteps } from '../shared/SteamSteps';
import { DataButton } from './DataButton';
import { PairedPc } from './PairedPc';
import { SavePicker } from './SavePicker';
import styles from './SaveStatus.module.css';

const FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const useSavedAt = () => FORMAT.format(useSaveStore((state) => state.open?.savedAt ?? 0));
const useIsLive = () => useSaveStore((state) => state.connection === 'live');

/** The day in the game, and either whether the site is following along or when the save is from. */
function Day() {
  const day = useSaveStore((state) => state.open?.save.day);
  const savedAt = useSavedAt();
  const isLive = useIsLive();
  const isTouch = useIsTouch();
  if (isTouch) {
    return (
      <span className={styles.saved}>
        <b>Day {day}</b>
        <span>{isLive ? 'Live' : savedAt}</span>
      </span>
    );
  }
  return (
    <>
      <span className={styles.dot} data-live={isLive || undefined} />
      {isLive ? 'Live' : 'Not live'}, day {day}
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

function FollowOptions({ isLive }: { isLive: boolean }) {
  return (
    <>
      <h3>{isLive ? 'Follow another save' : 'Follow your game'}</h3>
      <LiveSteps look={isLive ? 'plain' : 'primary'} />
      <p>Updates every time the game saves.</p>
      <h3>Or just open a save</h3>
      <SaveFilePicker />
    </>
  );
}

function LoadOptions() {
  const isFromPc = useSaveStore((state) => state.isFromPc);
  if (isFromPc) return <InstallTip />;
  return (
    <>
      <h3>Load a newer save</h3>
      <SteamSteps />
      <InstallTip />
    </>
  );
}

/** The paired PC comes first. Pairing needs a mod, so before that it comes last. */
function SaveOptions() {
  const isPaired = usePairedPc((state) => state.pc !== null);
  const isLive = useIsLive();
  const isTouch = useIsTouch();
  return (
    <>
      {isPaired && <PairedPc />}
      {isTouch ? <LoadOptions /> : <FollowOptions isLive={isLive} />}
      {RELAY && !isPaired && (
        <>
          <h3>Or pair with the game</h3>
          <PairSteps />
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
  const label = isTouch ? 'Load save' : 'Go live';
  return (
    <>
      <Freshness />
      <Menu label={isFollowing ? 'Save' : label} look={isFollowing ? 'plain' : 'primary'} closesOn={isTouch && save}>
        <div className={styles.panel}>
          <SavePicker />
          <p>Saved {savedAt}</p>
          <SaveOptions />
          {isPhone && <DataButton />}
        </div>
      </Menu>
    </>
  );
}
