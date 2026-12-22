import { forecastStats } from '../../core/genetics/kittenStats';
import type { Cat } from '../../core/model/cat';
import { STATS, sumStats } from '../../core/model/stats';
import { statTone } from '../shared/tones';
import styles from './DetailsPanel.module.css';

function CatStats({ cat }: { cat: Cat }) {
  return (
    <tr>
      <th scope="row">{cat.name}</th>
      {cat.baseStats.map((value, i) => (
        <td key={STATS[i]} data-tone={statTone(value)}>
          {value}
        </td>
      ))}
      <td>{sumStats(cat.baseStats)}</td>
    </tr>
  );
}

/** Both parents' stats at birth, and what a kitten would get on average. */
export function PairStats({ a, b, stimulation }: { a: Cat; b: Cat; stimulation: number }) {
  const averages = forecastStats(a, b, stimulation).map(({ expected }) => expected);
  return (
    <table className={styles.stats}>
      <thead>
        <tr>
          <td />
          {[...STATS, 'Sum'].map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <CatStats cat={a} />
        <CatStats cat={b} />
        <tr>
          <th scope="row">Kitten</th>
          {averages.map((value, i) => (
            <td key={STATS[i]} data-tone={statTone(Math.floor(value))}>
              {value.toFixed(1)}
            </td>
          ))}
          <td>{sumStats(averages).toFixed(1)}</td>
        </tr>
      </tbody>
    </table>
  );
}
