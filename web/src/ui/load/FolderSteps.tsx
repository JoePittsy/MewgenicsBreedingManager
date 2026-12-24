import { findSaveFolder } from '../../live/saveFolderPath';
import { CopyButton } from '../shared/CopyButton';
import styles from './Steps.module.css';

/** How to let the site follow the save folder. Browsers will not open a folder for a web page, so the next best thing is one paste away. */
export function FolderSteps() {
  const { path, steps } = findSaveFolder(navigator.userAgent);
  return (
    <>
      <ol className={styles.steps}>
        <li>
          <CopyButton label="Copy save folder path" text={path} />
        </li>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p data-tone="quiet">Updates every time the game saves, until you close this page.</p>
    </>
  );
}
