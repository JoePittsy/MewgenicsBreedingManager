import type { SetProgress } from '../../core/adventure/setBonuses';
import { ItemFacts } from './ItemFacts';
import styles from './SetList.module.css';

/** The sets that a cat wears several pieces of. Those without their bonus yet are faded. Shows nothing without any. */
export function SetList({ sets }: { sets: readonly SetProgress[] }) {
  if (sets.length === 0) return null;
  return (
    <section>
      <h3>Set bonuses</h3>
      <ul className={styles.sets}>
        {sets.map(({ id, name, effect, worn, needed, isActive }) => (
          <li key={id} data-active={isActive}>
            <span className={styles.name}>
              <b>{name}</b>
              <span data-tone={isActive ? 'good' : 'muted'}>{isActive ? `${worn} worn` : `Needs ${needed - worn} more`}</span>
            </span>
            <ItemFacts text={effect} />
          </li>
        ))}
      </ul>
    </section>
  );
}
