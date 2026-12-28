import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import { STATS } from '../../core/model/stats';
import type { CatScore } from '../../core/scoring/catScore';
import { activeRules, type CriterionId, ruleColumn } from '../../core/scoring/detailed';
import type { ScoringProfile } from '../../core/scoring/setup';
import { type StatBasis, statsFor } from '../../core/scoring/statBasis';
import type { ScoreView } from '../../storage/scoreView';
import { StatIcon } from '../shared/StatIcon';
import { STAT_NAMES } from '../shared/statNames';
import { statTone } from '../shared/tones';
import { CatCell } from '../table/CatCell';
import type { GridColumn } from '../table/column';
import { barOf, formatPoints, pointsTone, type ScoreContext, totalTone } from './points';

export type ScoreColumn = GridColumn<CatScore, ScoreContext>;

/** Id, name, and the width needed to show what the points are for. */
type FindingSpec = readonly [id: string, name: string, valueWidth: number, unit?: string];

const DETAILED: readonly (FindingSpec & { 0: CriterionId })[] = [
  ['total', 'Stat total', 76],
  ['rareSevens', 'Rare 7s', 120],
  ['highStats', 'High stats', 76],
  ['outclassed', 'Beaten on 7s', 98],
  ['charisma', 'Low charisma', 94],
  ['traits', 'Traits', 180],
  ['risk', 'Average risk', 88, '%'],
  ['age', 'Age', 52],
  ['sex', 'Sex', 44],
  ['sexuality', 'Sexuality', 72],
  ['libido', 'Libido', 66],
  ['aggression', 'Aggression', 82],
  ['love', 'Loves', 100],
  ['rivals', 'Rivals', 130],
];

const SIMPLE: readonly FindingSpec[] = [
  ['stats', 'Stat total', 76],
  ['traits', 'Traits', 180],
  ['inbreeding', 'Inbreeding', 84],
  ['libido', 'Libido', 66],
  ['aggression', 'Aggression', 82],
  ['passives', 'Passives', 70],
  ['abilities', 'Extra abilities', 98],
  ['sexuality', 'Sexuality', 72],
];

const POINTS_WIDTH = 40;

const NAME: ScoreColumn = {
  id: 'name',
  name: 'Name',
  heading: 'Cat',
  width: 250,
  phonePlace: 'cat',
  sortValue: ({ cat }) => cat.name,
  render: ({ cat }, { smallRows }) => (
    <CatCell cat={cat} facts={[GENDER_NAMES[cat.gender], placeOf(cat)]} isSmall={smallRows} />
  ),
};

/** Shown as part of the name, but a column of their own in exports. */
const NAME_PARTS: readonly ScoreColumn[] = [
  { id: 'gender', name: 'Sex', width: 0, sortValue: ({ cat }) => GENDER_NAMES[cat.gender] },
  { id: 'room', name: 'Room', width: 0, sortValue: ({ cat }) => placeOf(cat) },
];

const TOTAL: ScoreColumn = {
  id: 'score',
  name: 'Score',
  width: 70,
  phonePlace: 'end',
  isCentred: true,
  isStrong: true,
  startDescending: true,
  sortValue: ({ total }) => total,
  text: ({ total }) => total.toFixed(1),
  tone: ({ total }, context) => totalTone(total, context),
};

function statColumns(basis: StatBasis): ScoreColumn[] {
  const read = (score: CatScore, i: number) => statsFor(score.cat, basis)[i] ?? 0;
  return STATS.map((stat, i) => ({
    id: `stat:${stat}`,
    name: STAT_NAMES[stat],
    heading: <StatIcon stat={stat} />,
    width: 50,
    phonePlace: 'stat',
    isCentred: true,
    startDescending: true,
    sortValue: (score) => read(score, i),
    tone: (score) => statTone(read(score, i)),
  }));
}

function findingColumn([id, name, valueWidth, unit = '']: FindingSpec, cells: ScoreView['cells']): ScoreColumn {
  const valueText = ({ findings }: CatScore) => {
    const value = findings[id]?.value ?? '';
    return value === '' ? '' : `${value}${unit}`;
  };
  const pointsText = ({ points }: CatScore) => (points[id] ? formatPoints(points[id]) : '');
  const text = {
    points: pointsText,
    values: valueText,
    both: (score: CatScore) => [valueText(score), pointsText(score)].filter(Boolean).join('  '),
  }[cells];
  return {
    id: `points:${id}`,
    name,
    // Headings are small, so about seven pixels a letter is enough.
    width: cells === 'points' ? Math.max(name.length * 7 + 8, 52) : valueWidth + (cells === 'both' ? POINTS_WIDTH : 0),
    isCentred: true,
    startDescending: true,
    sortValue: ({ findings, points }) => (cells === 'values' ? (findings[id]?.value ?? null) : (points[id] ?? 0)),
    text,
    tone: ({ points }) => pointsTone(points[id]),
    bar: (score, context) => barOf(score, id, context),
  };
}

export const SCORE_COLUMN = TOTAL.id;

/** The columns for the kind of scoring in use. Those that make no difference to anyone are left out. */
export function listColumns(profile: ScoringProfile, { view, peaks }: ScoreContext, needsStats = false): ScoreColumn[] {
  const { basis, rules } = profile.detailed;
  const isDetailed = view.mode === 'detailed';
  const ruleSpecs = activeRules(rules).map((rule): FindingSpec => [ruleColumn(rule), rule.name || 'Custom rule', 90]);
  const specs = isDetailed ? [...DETAILED, ...ruleSpecs] : SIMPLE;
  const shown = specs.filter(([id]) => view.cells !== 'points' || peaks[id]);
  return [
    NAME,
    TOTAL,
    ...(view.showsStats || needsStats ? statColumns(isDetailed ? basis : 'birth') : []),
    ...shown.map((spec) => findingColumn(spec, view.cells)),
  ];
}

/** The columns on show, with everything that is part of the name spelled out. */
export function forExport([name, ...others]: readonly ScoreColumn[]): ScoreColumn[] {
  return [...(name ? [name] : []), ...NAME_PARTS, ...others];
}
