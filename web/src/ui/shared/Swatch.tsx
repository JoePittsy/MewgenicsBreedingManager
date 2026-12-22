import styles from './Swatch.module.css';

/** The colour of a tag. */
export function Swatch({ color, title }: { color: string; title?: string }) {
  return <span className={styles.swatch} style={{ background: color }} title={title} />;
}
