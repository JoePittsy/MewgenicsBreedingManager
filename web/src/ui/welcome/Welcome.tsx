import { findSaveFolder } from '../../live/saveFolderPath';
import { uploadSource } from '../../live/saveSource';
import { connect } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import { CopyPathButton } from '../shared/CopyPathButton';
import { FilePicker } from '../shared/FilePicker';
import styles from './Welcome.module.css';

export function Welcome() {
  const problem = useSaveStore((state) => state.problem);
  const { steps } = findSaveFolder(navigator.userAgent);
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Mewgenics Breeding Manager</h1>
      <p className={styles.intro}>See every cat in your save: stats, abilities, mutations and family.</p>

      <section className={styles.card}>
        <h2>Follow your game live</h2>
        <CopyPathButton look="primary" />
        <ol className={styles.steps}>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className={styles.quiet}>Your cats then update by themselves each time the game saves.</p>
      </section>

      <section className={styles.card}>
        <h2>Or look at a save once</h2>
        <FilePicker label="Choose save file" accept=".sav" icon="folder" onPick={(file) => connect(uploadSource(file))} />
      </section>

      {problem && (
        <p role="alert" className={styles.problem}>
          {problem}
        </p>
      )}
      <p className={styles.quiet}>Your save is only ever read, and it never leaves this computer.</p>
    </main>
  );
}
