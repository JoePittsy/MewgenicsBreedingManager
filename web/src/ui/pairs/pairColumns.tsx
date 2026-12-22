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
    width: 230,
    phonePlace: 'cat',
    sortValue: ({ a }) => a.name,
    render: ({ a, b }, { marks }) => <PartnerCell cat={a} partner={b} isMustBreed={marks.isMustBreed(a)} />,
  },
  {
    id: 'b',
    name: 'Partner',
    width: 230,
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
    width: 48,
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
    name: 'Chance of kittens each night, if the two have the room to themselves',
    heading: 'Kittens a night',
    width: 112,
    phonePlace: 'end',
    isCentred: true,
    isStrong: true,
    startDescending: true,
    sortValue: (pair, { nightly }) => nightly(pair),
    text: (pair, { nightly }) => percent(nightly(pair)),
  },
  {
    id: 'risk',
    name: 'Chance that a kitten is born with a disorder or defect of its own',
    heading: 'Defect risk',
    width: 86,
    phonePlace: 'under',
    phoneLabel: 'Risk',
    isCentred: true,
    sortValue: ({ risk }) => risk,
    text: ({ risk }) => percent(risk),
    tone: ({ risk }) => riskTone(risk) ?? 'quiet',
  },
];

export const PAIR_COLUMNS: readonly PairColumn[] = [...CAT_COLUMNS, ...KITTEN_STAT_COLUMNS, ...CHANCE_COLUMNS];
