import { expect, it } from 'vitest';
import { findAvailableClasses } from '../../src/core/adventure/classFit';
import { canAdventure, whyNoAdventure } from '../../src/core/cats/eligibility';
import { isInGroup } from '../../src/core/cats/filters';
import { DEFAULT_THRESHOLDS, makeGrader } from '../../src/core/cats/grading';
import { recommendActions } from '../../src/core/recommendations/recommend';
import { SaveReader } from '../../src/core/save/saveReader';
import { readSample, SAMPLE_NAMES } from '../golden/samples';
import { makeCat } from './makeCat';

const NO_MARKS = { isMustBreed: () => false, isBlocked: () => false };
const GRADER = makeGrader(DEFAULT_THRESHOLDS);

it('lets grown cats in the house go once', () => {
  expect(whyNoAdventure(makeCat())).toBeNull();
  expect(whyNoAdventure(makeCat({ isRetired: true }))).toBe('Retired');
  expect(whyNoAdventure(makeCat({ isKitten: true }))).toBe('Still a kitten');
  expect(canAdventure(makeCat({ status: 'adventure' }))).toBe(false);
  expect(canAdventure(makeCat({ status: 'gone' }))).toBe(false);
});

it('reads who is retired from the save, whatever their stats and abilities', () => {
  const { cats } = new SaveReader().read(readSample('202cats.sav'));
  const isRetired = (key: number) => cats.find((cat) => cat.key === key)?.isRetired;
  // Two went out and came back with only three abilities. The third has four, but is not retired.
  expect([isRetired(1), isRetired(3), isRetired(50)]).toEqual([true, true, false]);
});

it.each(SAMPLE_NAMES)('never offers kittens or retired cats from %s', (name) => {
  const { cats, day } = new SaveReader().read(readSample(name));
  const { adventure } = recommendActions(cats, findAvailableClasses(cats), NO_MARKS, GRADER);
  const offered = [...adventure.map(({ cat }) => cat), ...cats.filter((cat) => isInGroup(cat, 'canAdventure', GRADER))];
  expect(offered.length).toBeGreaterThan(0);
  for (const { status, isRetired, birthDay, disorders } of offered) {
    expect({ status, isRetired }).toEqual({ status: 'house', isRetired: false });
    expect(day - (birthDay ?? 0)).toBeGreaterThanOrEqual(2);
    expect(disorders).not.toContain('EternalYouth');
  }
});
