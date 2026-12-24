import { RELAY } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import { useIsTouch } from '../../state/screen';
import { CatPicture } from '../shared/CatPicture';
import { InstallTip } from '../shared/InstallTip';
import { LiveSteps } from '../shared/LiveSteps';
import { PairSteps } from '../shared/PairSteps';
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

/** Follows the game from any device, once a mod is in place. */
function PairOption({ title }: { title: string }) {
  return (
    RELAY && (
      <section className={styles.live}>
        <h2>{title}</h2>
        <PairSteps />
      </section>
    )
  );
}

/** For the computer that the game is played on. */
function FollowOptions() {
  return (
    <>
      <section className={styles.live}>
        <h2>Follow your game live</h2>
        <LiveSteps />
        <p className={styles.quiet}>Updates every time the game saves.</p>
      </section>
      <PairOption title="Or pair with the game" />
      <section className={styles.once}>
        <h2>Or just open a save</h2>
        <SaveFilePicker />
      </section>
    </>
  );
}

/** For a phone or tablet, which has no save of its own. */
function LoadOptions() {
  return (
    <>
      <PairOption title="Follow your game live" />
      <section className={styles.live}>
        <h2>{RELAY ? 'Or get' : 'Get'} your save from Steam</h2>
        <SteamSteps />
      </section>
      {!RELAY && (
        <section className={styles.live}>
          <h2>Or follow your game live</h2>
          <p>Open this page on the computer you play on.</p>
        </section>
      )}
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
      <p>See who to keep and who to breed.</p>
      <LineUp />
      {isTouch ? <LoadOptions /> : <FollowOptions />}
      {problem && (
        <p role="alert" data-tone="bad">
          {problem}
        </p>
      )}
      <p className={styles.quiet}>{RELAY ? 'Read only. Your save stays on this device. Pairing sends it encrypted.' : 'Read only. Your save never leaves this device.'}</p>
    </main>
  );
}
