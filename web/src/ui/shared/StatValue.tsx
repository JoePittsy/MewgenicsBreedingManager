import styles from './StatValue.module.css';

const BEST = 7;

/** A stat coloured from poor (red) to best (green). */
export function StatValue({ value }: { value: number }) {
  return (
    <span className={styles.stat} data-level={Math.min(Math.max(value, 1), BEST)}>
      {value}
    </span>
  );
}
