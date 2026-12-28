import type { RatedTrait } from '../../src/core/scoring/catTraits';
import type { CriterionId } from '../../src/core/scoring/detailed';
import type { Rating } from '../../src/core/scoring/ratings';
import type { Rule } from '../../src/core/scoring/setup';
import { DEFAULT_POINTS, type SimplePoints } from '../../src/core/scoring/simplePoints';
import { DEFAULT_WEIGHTS, type Weights } from '../../src/core/scoring/weights';

/* The same setup as in `desktop_scores.py`. Keep the two alike. */

export const WEIGHTS: Weights = {
  ...DEFAULT_WEIGHTS,
  rareUpTo: 3,
  highFrom: 6,
  outclassed: -1.5,
  outclassedBy: 2,
  lowCharisma: -1,
  oldFrom: 4,
  gay: 0.7,
  bi: 0.3,
  safeUpTo: 3,
  loverInRoom: 0.4,
  rivalInRoom: -0.6,
};

/** The desktop app's columns, in its order. */
export const DESKTOP_COLUMNS: readonly CriterionId[] = [
  'total', 'age', 'rareSevens', 'highStats', 'outclassed', 'charisma', 'sexuality',
  'libido', 'sex', 'risk', 'aggression', 'rivals', 'love', 'traits',
];

const rule = (id: string, group: Pick<Rule, 'match' | 'conditions'>): Rule => ({ id, name: id, points: 1, isOn: true, ...group });

export const RULES: readonly Rule[] = [
  rule('a', {
    match: 'all',
    conditions: [
      { kind: 'choice', field: 'sex', is: true, value: 'female' },
      { kind: 'number', field: 'total', compare: '≥', value: 35 },
    ],
  }),
  rule('b', {
    match: 'any',
    conditions: [
      { kind: 'number', field: 'STR', compare: '=', value: 7 },
      { kind: 'choice', field: 'libido', is: false, value: 'average' },
    ],
  }),
  rule('c', {
    match: 'all',
    conditions: [
      { kind: 'number', field: 'score', compare: '>', value: 8 },
      { kind: 'number', field: 'risk', compare: '<', value: 10 },
    ],
  }),
  rule('d', {
    match: 'all',
    conditions: [
      { kind: 'number', field: 'age', compare: '≤', value: 6 },
      { kind: 'choice', field: 'sexuality', is: false, value: 'straight' },
    ],
  }),
];

/** The desktop app has no kinds, so abilities, passives and disorders go by their id alone. */
export function ratingFor({ key, kind }: Pick<RatedTrait, 'key' | 'kind'>): Rating | undefined {
  const name = kind === 'mutation' || kind === 'defect' ? key : key.slice(kind.length + 1);
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  return (['top', 'good', 'neutral', 'bad', undefined] as const)[sum % 5];
}

export const POINTS: SimplePoints = { ...DEFAULT_POINTS, perPassive: 3, perExtraAbility: 2 };
export const SIMPLE_TRAIT_POINTS: Partial<Record<Rating, number>> = { top: 1, good: 1, bad: -5 };
