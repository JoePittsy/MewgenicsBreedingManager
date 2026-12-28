import { roomName } from '../../../core/cats/labels';
import { STATS } from '../../../core/model/stats';
import {
  CHOICE_FIELDS,
  type ChoiceField,
  type Condition,
  NUMBER_FIELDS,
  type NumberField,
  type TraitTest,
} from '../../../core/scoring/conditions';

const STAT_NAMES = Object.fromEntries(STATS.map((stat) => [stat, stat])) as Record<(typeof STATS)[number], string>;

export const NUMBER_NAMES: Record<NumberField, string> = {
  score: 'Score',
  total: 'Stat total',
  ...STAT_NAMES,
  sevens: 'Number of 7s',
  age: 'Age',
  risk: 'Average risk (%)',
  children: 'Children in the group',
};

export const CHOICE_NAMES: Record<ChoiceField, string> = {
  sex: 'Sex',
  sexuality: 'Sexuality',
  libido: 'Libido',
  aggression: 'Aggression',
  room: 'Room',
  injured: 'Injured',
};

export const TRAIT_TEST_NAMES: Record<TraitTest, string> = { any: 'has any of', all: 'has all of', none: 'has none of' };

const LEVEL_OPTIONS = { low: 'Low', average: 'Average', high: 'High' };
const CHOICES: Record<Exclude<ChoiceField, 'room'>, Record<string, string>> = {
  sex: { female: 'Female', male: 'Male', unknown: 'Either (?)' },
  sexuality: { straight: 'Straight', bi: 'Bi', gay: 'Gay' },
  libido: LEVEL_OPTIONS,
  aggression: LEVEL_OPTIONS,
  injured: { yes: 'Yes', no: 'No' },
};

/** What a choice can be, with the names to show. */
export function optionsOf(field: ChoiceField, rooms: readonly string[]): Record<string, string> {
  return field === 'room' ? Object.fromEntries(rooms.map((room) => [room, roomName(room)])) : CHOICES[field];
}

/** Where to start from, which is more helpful than zero. */
const FIRST_VALUES: Partial<Record<NumberField, number>> = { score: 10, total: 40, sevens: 1, age: 5, risk: 10, children: 1 };
const AT_MOST: readonly NumberField[] = ['age', 'risk'];

/** Names a condition's subject in one word, for use as the value of a list of them. */
export function subjectOf(condition: Condition): string {
  return condition.kind === 'traits' ? 'traits' : condition.field;
}

export function startCondition(subject: string, rooms: readonly string[]): Condition {
  const number = NUMBER_FIELDS.find((field) => field === subject);
  if (number) {
    return { kind: 'number', field: number, compare: AT_MOST.includes(number) ? '≤' : '≥', value: FIRST_VALUES[number] ?? 7 };
  }
  const choice = CHOICE_FIELDS.find((field) => field === subject);
  if (choice) return { kind: 'choice', field: choice, is: true, value: Object.keys(optionsOf(choice, rooms))[0] ?? '' };
  return { kind: 'traits', has: 'any', keys: [] };
}
