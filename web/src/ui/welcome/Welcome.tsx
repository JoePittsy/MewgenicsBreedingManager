import { useSaveStore } from '../../state/saveStore';
import { useIsTouch } from '../../state/screen';
import { CatPicture } from '../shared/CatPicture';
import { InstallTip } from '../shared/InstallTip';
import { LiveSteps } from '../shared/LiveSteps';
import { SaveFilePicker } from '../shared/SaveFilePicker';
import { SteamSteps } from '../shared/SteamSteps';
import lineUp from './lineUp.json';
import styles from './Welcome.module.css';

const PICTURE_SIZE = 116;

/** A few cats standing on the box below them. `feet` is how far down its picture each cat's feet are. */
function LineUp() {
  return (
    <div className={styles.lineUp}>
      {lineUp.map(({ feet, look }) => (
        <span key={feet} style={{ marginBottom: (feet - 1) * PICTURE_SIZE }}>
          <CatPicture cat={{ look }} size={PICTURE_SIZE} />
        </span>
      ))}
    </div>
  );
}

/** For the computer that the game is played on. */
function FollowOptions() {
  return (
    <>
      <section className={styles.live}>
        <h2>Follow your game live</h2>
        <LiveSteps />
        <p className={styles.quiet}>Your cats then update by themselves each time the game saves.</p>
      </section>
      <section className={styles.once}>
        <h2>Or look at a save once</h2>
        <SaveFilePicker />
      </section>
    </>
  );
}

/** For a phone or tablet, which has no save of its own. */
function LoadOptions() {
  return (
    <>
      <section className={styles.live}>
        <h2>Get your save from Steam</h2>
        <SteamSteps />
      </section>
      <section className={styles.live}>
        <h2>Or follow your game live</h2>
        <p>Open this page on the computer you play on, and your cats update each time the game saves.</p>
      </section>
      <InstallTip />
    </>
  );
}

export function Welcome() {
  const problem = useSaveStore((state) => state.problem);
  const isTouch = useIsTouch();
  return (
    <main className={styles.page}>
      <h1>Mewgenics Breeding Manager</h1>
      <p>Open your save to see which cats to keep, who to pair up and where everyone should sleep.</p>
      <LineUp />
      {isTouch ? <LoadOptions /> : <FollowOptions />}
      {problem && (
        <p role="alert" data-tone="bad">
          {problem}
        </p>
      )}
      <p className={styles.quiet}>Your save is only ever read, and it never leaves this device.</p>
    </main>
  );
}
