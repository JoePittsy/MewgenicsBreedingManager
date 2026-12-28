import type { Tone } from '../shared/tones';
import styles from './Details.module.css';

export type Fact = readonly [name: string, value: string, tone?: Tone];

/** Short facts, two to a line. Those without a value are left out. */
export function Facts({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className={styles.facts}>
      {facts
        .filter(([, value]) => value)
        .map(([name, value, tone]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd data-tone={tone}>{value}</dd>
          </div>
        ))}
    </dl>
  );
}
