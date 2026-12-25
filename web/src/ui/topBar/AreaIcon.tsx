import styles from './AreaIcon.module.css';

export type AreaIconName = 'bulb' | 'cat' | 'heart' | 'house';

/** One of the game's own drawings. */
export function AreaIcon({ name }: { name: AreaIconName }) {
  return <span className={styles.icon} data-icon={name} aria-hidden />;
}
