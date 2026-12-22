import { memo } from 'react';
import type { Conditions, Pair } from '../../core/breeding/pair';
import { GENDER_LETTERS } from '../../core/cats/labels';
import { nightlyChance } from '../../core/genetics/attraction';
import { forecastStats, type StatForecast } from '../../core/genetics/kittenStats';
import type { Cat } from '../../core/model/cat';
import { STATS } from '../../core/model/stats';
import type { BreedingMarks } from '../../core/recommendations/keepers';
import { useBreedingMarks } from '../../state/breedingMarks';
import { useBreedingConditions } from '../../state/breedingRoom';
import { selectCats, useViewStore } from '../../state/viewStore';
import { percent, riskTone } from '../shared/format';
import tables from '../shared/Table.module.css';
import { statTone } from '../shared/tones';
import { pairNotes, pairRooms } from './pairNotes';

/** More would take longer to draw than anyone would spend reading them. */
const MOST_ROWS = 200;

interface PairTableProps {
  pairs: readonly Pair[];
  /** Show one cat a row, for when the other is the same in all of them. */
  showsPartnerOnly: boolean;
}

function StatRange({ stat: { low, high, expected } }: { stat: StatForecast }) {
  return <td data-tone={statTone(Math.floor(expected))}>{low === high ? low : `${low}–${high}`}</td>;
}

function CatCell({ cat, onClick }: { cat: Cat; onClick(): void }) {
  return (
    <td>
      <button type="button" onClick={onClick}>
        {cat.name}
      </button>{' '}
      <span data-tone="quiet">{GENDER_LETTERS[cat.gender]}</span>
    </td>
  );
}

interface PairRowProps {
  pair: Pair;
  showsPartnerOnly: boolean;
  isSelected: boolean;
  marks: BreedingMarks;
  conditions: Conditions;
}

const PairRow = memo(function PairRow({ pair, showsPartnerOnly, isSelected, marks, conditions }: PairRowProps) {
  const { a, b, risk, score, inbreeding } = pair;
  const stats = forecastStats(a, b, conditions.stimulation);
  const select = () => selectCats([a.key, b.key]);
  const expectedSum = stats.reduce((sum, stat) => sum + stat.expected, 0);
  return (
    <tr aria-selected={isSelected} onClick={select}>
      {!showsPartnerOnly && <CatCell cat={a} onClick={select} />}
      <CatCell cat={b} onClick={select} />
      <td>{pairRooms(a, b)}</td>
      {stats.map((stat, i) => (
        <StatRange key={STATS[i]} stat={stat} />
      ))}
      <td>{expectedSum.toFixed(1)}</td>
      <td data-tone={riskTone(risk)}>{percent(risk)}</td>
      <td>{percent(inbreeding)}</td>
      <td>{percent(nightlyChance(a, b, conditions.comfort))}</td>
      <td>{score.toFixed(1)}</td>
      <td>{pairNotes(pair, marks)}</td>
    </tr>
  );
});

const HEADINGS = [
  ['Rooms', 'Where the two cats are now'],
  ...STATS.map((stat) => [stat, `What a kitten can get for ${stat}`]),
  ['Sum', "The total of a kitten's stats, on average"],
  ['Risk', 'Chance that a kitten is born with a disorder or defect of its own'],
  ['Inbred', 'How inbred a kitten would be'],
  ['Per night', 'Chance of kittens each night, if the two have the room to themselves'],
  ['Score', 'Compares pairs by stats, risk, attraction and temper. Higher is better'],
  ['Notes', ''],
] as const;

export function PairTable({ pairs, showsPartnerOnly }: PairTableProps) {
  const selected = useViewStore((state) => state.selected);
  const marks = useBreedingMarks();
  const conditions = useBreedingConditions();
  const isSelected = ({ a, b }: Pair) => selected.size === 2 && selected.has(a.key) && selected.has(b.key);
  return (
    <table className={`${tables.table} ${tables.list} ${tables.selectable}`}>
      <thead>
        <tr>
          {(showsPartnerOnly ? ['Partner'] : ['Cat', 'Partner']).map((name) => (
            <th key={name}>{name}</th>
          ))}
          {HEADINGS.map(([name, title]) => (
            <th key={name} title={title}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {pairs.slice(0, MOST_ROWS).map((pair) => (
          <PairRow
            key={`${pair.a.key} ${pair.b.key}`}
            pair={pair}
            showsPartnerOnly={showsPartnerOnly}
            isSelected={isSelected(pair)}
            marks={marks}
            conditions={conditions}
          />
        ))}
      </tbody>
    </table>
  );
}

export function describePairCount(count: number): string {
  return count > MOST_ROWS ? `First ${MOST_ROWS} of ${count.toLocaleString()} pairs` : `${count} pairs`;
}
