import type { Trait } from '../../core/cats/traits';
import { percent } from '../shared/format';
import styles from './Traits.module.css';

interface TraitsProps {
  title: string;
  /** `chance` is how likely a kitten is to inherit it. */
  traits: readonly (Trait & { chance?: number })[];
  isBad?: boolean;
}

/** A titled list of what a cat has, each with what it does. Shows nothing when there are none. */
export function Traits({ title, traits, isBad }: TraitsProps) {
  if (traits.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={isBad ? `${styles.traits} ${styles.bad}` : styles.traits}>
        {traits.map(({ name, effect, chance }) => (
          <li key={name}>
            {chance !== undefined && <span className={styles.chance}>{percent(chance)}</span>}
            <span>
              <b>{name}</b> {effect}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
