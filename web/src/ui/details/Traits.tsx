import type { Trait } from '../../core/cats/traits';
import styles from './Traits.module.css';

interface TraitsProps {
  title: string;
  traits: readonly Trait[];
  isBad?: boolean;
}

/** A titled list of what a cat has, each with what it does. Shows nothing when there are none. */
export function Traits({ title, traits, isBad }: TraitsProps) {
  if (traits.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={isBad ? `${styles.traits} ${styles.bad}` : styles.traits}>
        {traits.map(({ name, effect }) => (
          <li key={name}>
            <b>{name}</b> {effect}
          </li>
        ))}
      </ul>
    </section>
  );
}
