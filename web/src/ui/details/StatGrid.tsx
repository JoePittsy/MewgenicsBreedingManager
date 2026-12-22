import type { Cat } from '../../core/model/cat';
import { STATS, sumStats } from '../../core/model/stats';
import { StatValue } from '../shared/StatValue';
import styles from './DetailsPanel.module.css';

export function StatGrid({ cat }: { cat: Cat }) {
  const rows = [
    ['Birth', cat.baseStats],
    ['Now', cat.totalStats],
  ] as const;
  return (
    <table className={styles.stats}>
      <thead>
        <tr>
          <td />
          {STATS.map((stat) => (
            <th key={stat} scope="col">
              {stat}
            </th>
          ))}
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, values]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {values.map((value, i) => (
              <td key={STATS[i]}>
                <StatValue value={value} />
              </td>
            ))}
            <td>{sumStats(values)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
