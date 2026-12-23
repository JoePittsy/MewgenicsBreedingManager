import styles from './SetFrame.module.css';

const PIPES = 'M20 7H80Q93 7 93 20V80Q93 93 80 93H20Q7 93 7 80V20Q7 7 20 7z';
/** Each a little box over the pipes: one halfway along every side. */
const JOINTS = 'M41 1H59V13H41zM41 87H59V99H41zM1 41H13V59H1zM87 41H99V59H87z';

/** The metal frame that the game puts around the pieces of a set that gives its bonus. */
export function SetFrame() {
  return (
    <svg className={styles.frame} viewBox="0 0 100 100" aria-hidden>
      <path className={styles.outline} d={PIPES} />
      <path className={styles.pipes} d={PIPES} />
      <path className={styles.joints} d={JOINTS} />
    </svg>
  );
}
