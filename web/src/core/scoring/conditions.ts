import { personalityLevel } from '../cats/traitLevels';
import { STATS } from '../model/stats';
import { ratedTraitsOf } from './catTraits';
import { type Scope, type Subject, TOP_STAT } from './scope';
import { isInjured } from './statBasis';

export const NUMBER_FIELDS = ['score', 'total', ...STATS, 'sevens', 'age', 'risk', 'children'] as const;
export type NumberField = (typeof NUMBER_FIELDS)[number];

export const CHOICE_FIELDS = ['sex', 'sexuality', 'libido', 'aggression', 'room', 'injured'] as const;
export type ChoiceField = (typeof CHOICE_FIELDS)[number];

const COMPARE = {
  '≥': (a: number, b: number) => a >= b,
  '>': (a: number, b: number) => a > b,
  '≤': (a: number, b: number) => a <= b,
  '<': (a: number, b: number) => a < b,
  '=': (a: number, b: number) => a === b,
  '≠': (a: number, b: number) => a !== b,
};
export type Comparison = keyof typeof COMPARE;
export const COMPARISONS = Object.keys(COMPARE) as Comparison[];

export const TRAIT_TESTS = ['any', 'all', 'none'] as const;
export type TraitTest = (typeof TRAIT_TESTS)[number];

/** Something that is true or false of a cat. */
export type Condition =
  | { kind: 'number'; field: NumberField; compare: Comparison; value: number }
  | { kind: 'choice'; field: ChoiceField; is: boolean; value: string }
  | { kind: 'traits'; has: TraitTest; keys: readonly string[] };

export interface ConditionGroup {
  match: 'all' | 'any';
  conditions: readonly Condition[];
}

/** What conditions are checked against. */
export interface Facts {
  subject: Subject;
  scope: Scope;
  risk: number | null;
  score: number;
}

function readNumber(field: NumberField, { subject, scope, risk, score }: Facts): number | null {
  switch (field) {
    case 'score':
      return score;
    case 'total':
      return subject.total;
    case 'sevens':
      return subject.stats.filter((value) => value >= TOP_STAT).length;
    case 'age':
      return subject.age;
    case 'risk':
      return risk === null ? null : risk * 100;
    case 'children':
      return subject.cat.children.filter((key) => scope.subjectsByKey.get(key)?.isInScope).length;
    default:
      return subject.stats[STATS.indexOf(field)] ?? null;
  }
}

const READ_CHOICE: Record<ChoiceField, (subject: Subject) => string> = {
  sex: ({ cat }) => cat.gender,
  sexuality: ({ cat }) => cat.sexuality,
  libido: ({ cat }) => personalityLevel(cat.libido) || 'average',
  aggression: ({ cat }) => personalityLevel(cat.aggression) || 'average',
  room: ({ cat }) => cat.room,
  injured: ({ cat }) => (isInjured(cat) ? 'yes' : 'no'),
};

function isMet(condition: Condition, facts: Facts): boolean {
  if (condition.kind === 'number') {
    const value = readNumber(condition.field, facts);
    return value !== null && COMPARE[condition.compare](value, condition.value);
  }
  if (condition.kind === 'choice') {
    return (READ_CHOICE[condition.field](facts.subject) === condition.value) === condition.is;
  }
  const { has, keys } = condition;
  const own = new Set(ratedTraitsOf(facts.subject.cat).map(({ key }) => key));
  if (has === 'all') return keys.every((key) => own.has(key));
  return keys.some((key) => own.has(key)) === (has === 'any');
}

/** Whether a cat meets the conditions. Call only when there are some. */
export function meets({ match, conditions }: ConditionGroup, facts: Facts): boolean {
  const test = (condition: Condition) => isMet(condition, facts);
  return match === 'all' ? conditions.every(test) : conditions.some(test);
}
