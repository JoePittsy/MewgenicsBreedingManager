import { memo } from 'react';
import type { Conditions } from '../../core/breeding/pair';
import { nightlyChance } from '../../core/genetics/attraction';
import { forecastStats } from '../../core/genetics/kittenStats';
import type { GoalPair } from '../../core/planning/goalPairs';
import type { Wishes } from '../../core/planning/goals';
import { describeTraitKey } from '../../core/scoring/catTraits';
import { useBreedingConditions } from '../../state/breedingRoom';
import { selectCats, useViewStore } from '../../state/viewStore';
import { CatCell } from '../pairs/CatCell';
import { pairRooms } from '../pairs/pairNotes';
import { percent, riskTone } from '../shared/format';
import tables from '../shared/Table.module.css';

/** Nobody needs more to choose from, and each row takes time to draw. */
const MOST_ROWS = 100;

const HEADINGS = [
  ['Cat', ''],
  ['Partner', ''],
  ['Rooms', 'Where the two cats are now'],
  ['Sum', "The total of a kitten's stats, on average"],
  ['Risk', 'Chance that a kitten is born with a disorder or defect of its own'],
  ['Per night', 'Chance of kittens each night, if the two have the room to themselves'],
  ['Score', 'Compares pairs by the traits and stats you want, risk, attraction and temper. Higher is better'],
  ['Unwanted', 'Traits to avoid, and the chance that a kitten has each one'],
  ['Wanted', 'Traits you want, and the chance that a kitten has each one'],
] as const;

function listOdds({ odds }: GoalPair, wishes: Wishes, sign: 1 | -1): string {
  return [...odds]
    .filter(([key]) => (wishes[key] ?? 0) * sign > 0)
    .sort((x, y) => Math.abs(wishes[y[0]] ?? 0) - Math.abs(wishes[x[0]] ?? 0) || y[1] - x[1])
    .map(([key, chance]) => `${describeTraitKey(key).name} ${percent(chance)}`)
    .join(', ');
}

interface GoalPairRowProps {
  pair: GoalPair;
  wishes: Wishes;
  isSelected: boolean;
  conditions: Conditions;
}

const GoalPairRow = memo(function GoalPairRow({ pair, wishes, isSelected, conditions }: GoalPairRowProps) {
  const { a, b, risk, score } = pair;
  const select = () => selectCats([a.key, b.key]);
  const sum = forecastStats(a, b, conditions.stimulation).reduce((total, stat) => total + stat.expected, 0);
  return (
    <tr aria-selected={isSelected} onClick={select}>
      <CatCell cat={a} onClick={select} />
      <CatCell cat={b} onClick={select} />
      <td>{pairRooms(a, b)}</td>
      <td>{sum.toFixed(1)}</td>
      <td data-tone={riskTone(risk)}>{percent(risk)}</td>
      <td>{percent(nightlyChance(a, b, conditions.comfort))}</td>
      <td>{score.toFixed(1)}</td>
      <td data-tone="bad">{listOdds(pair, wishes, -1)}</td>
      <td data-tone="good">{listOdds(pair, wishes, 1)}</td>
    </tr>
  );
});

export function GoalPairTable({ pairs, wishes }: { pairs: readonly GoalPair[]; wishes: Wishes }) {
  const selected = useViewStore((state) => state.selected);
  const conditions = useBreedingConditions();
  return (
    <table className={`${tables.table} ${tables.list} ${tables.selectable}`}>
      <thead>
        <tr>
          {HEADINGS.map(([name, title]) => (
            <th key={name} title={title}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {pairs.slice(0, MOST_ROWS).map((pair) => (
          <GoalPairRow
            key={`${pair.a.key} ${pair.b.key}`}
            pair={pair}
            wishes={wishes}
            isSelected={selected.size === 2 && selected.has(pair.a.key) && selected.has(pair.b.key)}
            conditions={conditions}
          />
        ))}
      </tbody>
    </table>
  );
}
