import { ageOf } from '../../core/cats/age';
import { GENDER_LETTERS, roomName, STATUS_NAMES } from '../../core/cats/labels';
import { inbreedingLevel, personalityLevel } from '../../core/cats/traitLevels';
import { className } from '../../core/gameData/classes';
import type { Cat } from '../../core/model/cat';
import { STATS, sumStats } from '../../core/model/stats';
import { useGrader } from '../../state/grader';
import { findPartners } from '../../state/pairsStore';
import { useSaveStore } from '../../state/saveStore';
import { showFamilyTree } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { Chips } from '../shared/Chips';
import { statTone } from '../shared/tones';
import styles from './DetailsPanel.module.css';

function StatTable({ cat }: { cat: Cat }) {
  const changes = cat.totalStats.map((total, i) => total - (cat.baseStats[i] ?? 0));
  const coloured = (name: string, values: readonly number[]) => (
    <tr>
      <th scope="row">{name}</th>
      {values.map((value, i) => (
        <td key={STATS[i]} data-tone={statTone(value)}>
          {value}
        </td>
      ))}
      <td>{sumStats(values)}</td>
    </tr>
  );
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
        {coloured('Base', cat.baseStats)}
        <tr data-tone="muted">
          <th scope="row">Change</th>
          {changes.map((change, i) => (
            <td key={STATS[i]}>{change > 0 ? `+${change}` : change}</td>
          ))}
          <td>{sumStats(changes)}</td>
        </tr>
        {coloured('Total', cat.totalStats)}
      </tbody>
    </table>
  );
}

function listAttributes(cat: Cat): string[] {
  const inbreeding = `${(cat.inbreeding * 100).toFixed(1)}% (${inbreedingLevel(cat.inbreeding)})`;
  const attributes = [
    ['Aggression', personalityLevel(cat.aggression)],
    ['Libido', personalityLevel(cat.libido)],
    ['Inbred', inbreeding],
    ['Sexuality', cat.sexuality],
  ];
  return attributes.filter(([, value]) => value).map(([name, value]) => `${name}: ${value}`);
}

/** Who the cat is: name, whereabouts, stats and personality. */
export function Identity({ cat }: { cat: Cat }) {
  const grader = useGrader();
  const today = useSaveStore((state) => state.open?.save.day ?? 0);
  const age = ageOf(cat, today);
  const place = cat.status === 'house' ? roomName(cat.room) : STATUS_NAMES[cat.status];
  const facts = [age === null ? '' : `Age ${age}`, place, className(cat.className)];
  return (
    <div>
      <header className={styles.head}>
        <h2>
          <span data-tone={grader.isExceptional(cat) ? 'exceptional' : undefined}>{cat.name}</span>{' '}
          <span className={styles.sex}>{GENDER_LETTERS[cat.gender]}</span>
        </h2>
        {cat.status !== 'gone' && <Button onClick={() => findPartners(cat.key)}>Find partners</Button>}
        <Button onClick={() => showFamilyTree(cat.key)}>Family tree</Button>
      </header>
      <p className={styles.facts}>{facts.filter(Boolean).join(', ')}</p>
      <StatTable cat={cat} />
      <Chips title="Attributes" names={listAttributes(cat)} />
    </div>
  );
}
