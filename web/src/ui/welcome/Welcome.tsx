import { uploadSource } from '../../live/saveSource';
import { connect } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import { CatPicture } from '../shared/CatPicture';
import { FilePicker } from '../shared/FilePicker';
import { LiveSteps } from '../shared/LiveSteps';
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

export function Welcome() {
  const problem = useSaveStore((state) => state.problem);
  return (
    <main className={styles.page}>
      <h1>Mewgenics Breeding Manager</h1>
      <p>Open your save to see which cats to keep, who to pair up and where everyone should sleep.</p>
      <LineUp />

      <section className={styles.live}>
        <h2>Follow your game live</h2>
        <LiveSteps />
        <p className={styles.quiet}>Your cats then update by themselves each time the game saves.</p>
      </section>

      <section className={styles.once}>
        <h2>Or look at a save once</h2>
        <FilePicker label="Choose save file" accept=".sav" onPick={(file) => connect(uploadSource(file))} />
      </section>

      {problem && (
        <p role="alert" data-tone="bad">
          {problem}
        </p>
      )}
      <p className={styles.quiet}>Your save is only ever read, and it never leaves this computer.</p>
    </main>
  );
}
