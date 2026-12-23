import { describe, expect, it } from 'vitest';
import { Family } from '../../src/core/family/family';
import { SaveReader } from '../../src/core/save/saveReader';
import { averageRisks } from '../../src/core/scoring/averageRisk';
import { countTraits } from '../../src/core/scoring/catTraits';
import { ruleColumn, scoreInDetail } from '../../src/core/scoring/detailed';
import { buildScope } from '../../src/core/scoring/scope';
import { scoreSimply } from '../../src/core/scoring/simple';
import { readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';
import { DESKTOP_COLUMNS, POINTS, ratingFor, RULES, SIMPLE_TRAIT_POINTS, WEIGHTS } from '../golden/scoringSetup';

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const save = new SaveReader().read(readSample(name));
  const { scores: expected, cats } = readExpected(name);
  // The desktop app gets the age of some cats wrong, so it is scored with the ages that it used.
  const ages = new Map(cats.map(({ key, age }) => [key, age as number | null]));
  const birthDayOf = (key: number) => {
    const age = ages.get(key) ?? null;
    return age === null ? null : save.day - age;
  };
  const house = save.cats
    .filter((cat) => cat.status === 'house')
    .map((cat) => ({ ...cat, birthDay: birthDayOf(cat.key) }));
  const traits = countTraits(house);

  it('gives the same Detailed scores as the desktop app', () => {
    // Birth defects count against a cat unless rated, so the ones the desktop app was given no rating for are neutral.
    const ratings = Object.fromEntries(traits.map((trait) => [trait.key, ratingFor(trait) ?? 'neutral']));
    const scope = buildScope({ cats: house, isInScope: ({ key }) => key % 3 !== 0, basis: 'birth', today: save.day });
    const risks = averageRisks(scope.subjects, new Family(save.cats), () => true);
    const scores = scoreInDetail(scope, risks, { weights: WEIGHTS, ratings, rules: RULES });
    expect(scores).toHaveLength(Object.keys(expected.detailed).length);
    for (const { cat, points, total } of scores) {
      const row = expected.detailed[cat.key] ?? [[]];
      const matches = RULES.map((rule) => points[ruleColumn(rule)] === 1);
      const actual = [...DESKTOP_COLUMNS.map((id) => points[id] ?? NaN), total - matches.filter(Boolean).length];
      // The desktop app rounds as it goes along.
      const differences = actual.map((value, i) => Math.abs(value - (row[i] as number)));
      expect(Math.max(...differences), `${cat.name}: ${actual.join()} but expected ${row.join()}`).toBeLessThan(0.006);
      expect(matches).toEqual(row.at(-1));
    }
  });

  it('gives the same Simple scores as the desktop app', () => {
    const rated = traits.filter(({ kind }) => kind === 'mutation' || kind === 'disorder');
    const points = Object.fromEntries(rated.map((trait) => [trait.key, SIMPLE_TRAIT_POINTS[ratingFor(trait) ?? 'neutral'] ?? 0]));
    const scores = house.map((cat) => [cat.key, scoreSimply(cat, { points: POINTS, traits: points, lowScore: 0 }).total]);
    expect(Object.fromEntries(scores)).toEqual(expected.simple);
  });
});
