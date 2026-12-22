import styles from './Chips.module.css';

interface ChipsProps {
  title: string;
  names: readonly string[];
  isBad?: boolean;
}

/** A titled group of short labels. Shows nothing when there are none. */
export function Chips({ title, names, isBad }: ChipsProps) {
  if (names.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={isBad ? `${styles.chips} ${styles.bad}` : styles.chips}>
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </section>
  );
}
