import type { Conditions, Pair } from '../../core/breeding/pair';
import { nightlyChance } from '../../core/genetics/attraction';
import { forecastStats, type StatForecast } from '../../core/genetics/kittenStats';
import { STATS } from '../../core/model/stats';
import type { BreedingMarks } from '../../core/recommendations/keepers';
import { percent, riskTone } from '../shared/format';
import { StatIcon } from '../shared/StatIcon';
import { STAT_NAMES } from '../shared/statNames';
import { statTone } from '../shared/tones';
import type { GridColumn } from '../table/column';
import { PartnerCell } from './PartnerCell';

export interface PairContext {
  marks: BreedingMarks;
  /** What a kitten of the pair can get for each stat. */
  forecast(pair: Pair): readonly StatForecast[];
  /** Chance of kittens each night. */
  nightly(pair: Pair): number;
}

export type PairColumn = GridColumn<Pair, PairContext>;

/** Several columns need the same forecast, and most pairs are never looked at. */
export function makePairContext({ stimulation, comfort }: Conditions, marks: BreedingMarks): PairContext {
  const known = new WeakMap<Pair, readonly StatForecast[]>();
  return {
    marks,
    nightly: ({ a, b }) => nightlyChance(a, b, comfort),
    forecast: (pair) => {
      const forecast = known.get(pair) ?? forecastStats(pair.a, pair.b, stimulation);
      known.set(pair, forecast);
      return forecast;
    },
  };
}

export const CAT_COLUMNS: readonly PairColumn[] = [
  {
    id: 'a',
    name: 'Cat',
    width: 206,
    phonePlace: 'cat',
    sortValue: ({ a }) => a.name,
    render: ({ a, b }, { marks }) => <PartnerCell cat={a} partner={b} isMustBreed={marks.isMustBreed(a)} />,
  },
  {
    id: 'b',
    name: 'Partner',
    width: 206,
    phonePlace: 'partner',
    sortValue: ({ b }) => b.name,
    render: ({ a, b }, { marks }) => <PartnerCell cat={b} partner={a} isMustBreed={marks.isMustBreed(b)} />,
  },
];

export const KITTEN_STAT_COLUMNS = STATS.map(
  (stat, i): PairColumn => ({
    id: stat,
    name: STAT_NAMES[stat],
    heading: <StatIcon stat={stat} />,
    width: 46,
    phonePlace: 'stat',
    isCentred: true,
    startDescending: true,
    sortValue: (pair, { forecast }) => forecast(pair)[i]?.expected ?? null,
    text: (pair, { forecast }) => {
      const { low = 0, high = 0 } = forecast(pair)[i] ?? {};
      return low === high ? String(low) : `${low}–${high}`;
    },
    tone: (pair, { forecast }) => statTone(Math.floor(forecast(pair)[i]?.expected ?? 0)),
  }),
);

const totalOf = (pair: Pair, { forecast }: PairContext) => forecast(pair).reduce((sum, { expected }) => sum + expected, 0);

export const KITTEN_TOTAL_COLUMN: PairColumn = {
  id: 'total',
  name: 'Stat total of an average kitten',
  heading: 'Total',
  width: 66,
  isCentred: true,
  startDescending: true,
  sortValue: totalOf,
  text: (pair, context) => totalOf(pair, context).toFixed(1),
};

export const CHANCE_COLUMNS: readonly PairColumn[] = [
  {
    id: 'nightly',
    name: 'Chance of kittens each night, alone in a room',
    heading: 'Chance if alone',
    width: 96,
    phonePlace: 'end',
    isCentred: true,
    isStrong: true,
    startDescending: true,
    sortValue: (pair, { nightly }) => nightly(pair),
    text: (pair, { nightly }) => percent(nightly(pair)),
  },
  {
    id: 'risk',
    name: 'Chance of a new disorder or birth defect',
    heading: 'Defect risk',
    width: 84,
    phonePlace: 'under',
    phoneLabel: 'Risk',
    isCentred: true,
    sortValue: ({ risk }) => risk,
    text: ({ risk }) => percent(risk),
    tone: ({ risk }) => riskTone(risk) ?? 'quiet',
  },
];

/** What the best pairs are listed by. */
const SCORE_COLUMN: PairColumn = {
  id: 'score',
  name: 'Pair score, from kitten stats, risk, manners and attraction',
  heading: 'Score',
  width: 56,
  isCentred: true,
  startDescending: true,
  sortValue: ({ score }) => score,
  text: ({ score }) => score.toFixed(1),
};

export const PAIR_COLUMNS: readonly PairColumn[] = [...CAT_COLUMNS, ...KITTEN_STAT_COLUMNS, SCORE_COLUMN, ...CHANCE_COLUMNS];
