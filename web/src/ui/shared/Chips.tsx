import styles from './Chips.module.css';

/** A titled group of short labels. */
export function Chips({ title, names }: { title: string; names: readonly string[] }) {
  return (
    <section>
      <h3>{title}</h3>
      <ul className={styles.chips}>
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </section>
  );
}
