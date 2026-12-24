import { RELAY } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import { InstallTip } from '../load/InstallTip';
import { LoadSave } from '../load/LoadSave';
import { CatPicture } from '../shared/CatPicture';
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
      <p>See who to keep and who to breed.</p>
      <LineUp />
      <section className={styles.load}>
        <h2>Load your save</h2>
        <LoadSave />
      </section>
      <InstallTip />
      {problem && (
        <p role="alert" data-tone="bad">
          {problem}
        </p>
      )}
      <p data-tone="quiet">Your save file is never changed. {RELAY ? 'It stays on this device, and pairing sends it encrypted.' : 'It never leaves this device.'}</p>
    </main>
  );
}
