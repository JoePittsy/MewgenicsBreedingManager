import { useSaveStore } from '../../state/saveStore';
import styles from './Header.module.css';

const FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Says how current the cats on screen are. */
export function LiveStatus() {
  const savedAt = useSaveStore((state) => state.open?.savedAt ?? 0);
  const isLive = useSaveStore((state) => state.connection === 'live');
  const problem = useSaveStore((state) => state.problem);
  const look = problem ? styles.trouble : isLive ? styles.live : '';
  return (
    <span className={styles.status} role="status">
      <span className={`${styles.dot} ${look}`} />
      {problem ?? `${isLive ? 'Live, last saved' : 'Saved'} ${FORMAT.format(savedAt)}`}
    </span>
  );
}
