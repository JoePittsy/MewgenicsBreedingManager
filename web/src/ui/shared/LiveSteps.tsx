import { findSaveFolder } from '../../live/saveFolderPath';
import { CopyButton } from './CopyButton';
import styles from './LiveSteps.module.css';

/** How to let the site follow the game. Browsers will not open a folder for a web page, so the next best thing is one paste away. */
export function LiveSteps({ look = 'primary' }: { look?: 'primary' | 'plain' }) {
  const { path, steps } = findSaveFolder(navigator.userAgent);
  return (
    <ol className={styles.steps}>
      <li>
        <CopyButton label="Copy save folder path" text={path} look={look} />
      </li>
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}
