import { STATS, sumStats } from '../../core/model/stats';
import { StatIcon } from '../shared/StatIcon';
import { statTone } from '../shared/tones';
import styles from './Details.module.css';

export interface StatRow {
  label: string;
  /** Averages are shown to one decimal place. */
  values: readonly number[];
}

const round = (value: number) => Number(value.toFixed(1));

/** One or more sets of stats, under the game's icons. */
export function StatRows({ rows }: { rows: readonly StatRow[] }) {
  return (
    <table className={styles.stats}>
      <thead>
        <tr>
          <td />
          {STATS.map((stat) => (
            <th key={stat} scope="col">
              <StatIcon stat={stat} />
            </th>
          ))}
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, values }) => (
          <tr key={label}>
            <th scope="row" title={label}>
              {label}
            </th>
            {values.map((value, i) => (
              <td key={STATS[i]} data-tone={statTone(round(value))}>
                {round(value)}
              </td>
            ))}
            <td>{round(sumStats(values))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
