import {
  CHOICE_FIELDS,
  COMPARISONS,
  type Condition,
  type ConditionGroup,
  NUMBER_FIELDS,
  TRAIT_TESTS,
} from '../core/scoring/conditions';
import { type Rating, RATINGS } from '../core/scoring/ratings';
import { DEFAULT_PROFILE, type DetailedSetup, type Rule, type ScoringProfile } from '../core/scoring/setup';
import { STAT_BASES } from '../core/scoring/statBasis';
import { asBoolean, asList, asObject, asOption, asText, isNumber, readEntries, readNumbers } from './json';

const isRating = (value: unknown): value is Rating => RATINGS.includes(value as Rating);
const isText = (value: unknown): value is string => typeof value === 'string';

function readCondition(value: unknown): Condition[] {
  const { kind, field, compare, value: wanted, is, has, keys } = asObject(value);
  if (kind === 'traits') return [{ kind, has: asOption(has, TRAIT_TESTS), keys: asList(keys).filter(isText) }];
  if (kind === 'choice' && CHOICE_FIELDS.includes(field as never) && isText(wanted)) {
    return [{ kind, field: asOption(field, CHOICE_FIELDS), is: asBoolean(is, true), value: wanted }];
  }
  if (kind === 'number' && NUMBER_FIELDS.includes(field as never) && isNumber(wanted)) {
    return [{ kind, field: asOption(field, NUMBER_FIELDS), compare: asOption(compare, COMPARISONS), value: wanted }];
  }
  return [];
}

function readGroup(value: unknown): ConditionGroup {
  const { match, conditions } = asObject(value);
  return { match: asOption(match, ['all', 'any']), conditions: asList(conditions).flatMap(readCondition) };
}

function readRule(value: unknown): Rule {
  const { id, name, points, isOn } = asObject(value);
  return {
    id: asText(id, crypto.randomUUID()),
    name: isText(name) ? name : '',
    points: isNumber(points) ? points : 0,
    isOn: asBoolean(isOn, true),
    ...readGroup(value),
  };
}

function readDetailed(value: unknown): DetailedSetup {
  const { basis, weights, ratings, rules, filter, hidesOthers } = asObject(value);
  return {
    basis: asOption(basis, STAT_BASES),
    weights: readNumbers(weights, DEFAULT_PROFILE.detailed.weights),
    ratings: readEntries(ratings, isRating),
    rules: asList(rules).map(readRule),
    filter: { isOn: asBoolean(asObject(filter).isOn, true), ...readGroup(filter) },
    hidesOthers: asBoolean(hidesOthers, false),
  };
}

/** Reads a scoring profile, with the usual setting for anything that is missing or makes no sense. */
export function readProfile(value: unknown): ScoringProfile {
  const { id, name, rooms, skipsKittens, detailed, simple } = asObject(value);
  const { points, traits, lowScore } = asObject(simple);
  return {
    id: asText(id, crypto.randomUUID()),
    name: asText(name, DEFAULT_PROFILE.name),
    rooms: Array.isArray(rooms) ? rooms.filter(isText) : null,
    skipsKittens: asBoolean(skipsKittens, false),
    detailed: readDetailed(detailed),
    simple: {
      points: readNumbers(points, DEFAULT_PROFILE.simple.points),
      traits: readEntries(traits, isNumber),
      lowScore: isNumber(lowScore) ? lowScore : DEFAULT_PROFILE.simple.lowScore,
    },
  };
}
