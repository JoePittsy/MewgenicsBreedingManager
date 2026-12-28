import { STATS } from '../../core/model/stats';
import { StatIcon } from './StatIcon';
import styles from './StatLine.module.css';
import type { Tone } from './tones';

export interface StatCell {
  text: string;
  tone?: Tone | undefined;
  /** For a stat that makes no difference. */
  isFaded?: boolean;
}

/** The seven stats side by side, each under its icon. */
export function StatLine({ cells }: { cells: readonly StatCell[] }) {
  return (
    <dl className={styles.stats}>
      {STATS.map((stat, i) => (
        <div key={stat} data-faded={cells[i]?.isFaded || undefined}>
          <dt>
            <StatIcon stat={stat} />
          </dt>
          <dd data-tone={cells[i]?.tone}>{cells[i]?.text}</dd>
        </div>
      ))}
    </dl>
  );
}
