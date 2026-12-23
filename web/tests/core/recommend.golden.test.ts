import { describe, expect, it } from 'vitest';
import { findAvailableClasses } from '../../src/core/adventure/classFit';
import { DEFAULT_THRESHOLDS, makeGrader } from '../../src/core/cats/grading';
import { ACTIONS, recommendActions } from '../../src/core/recommendations/recommend';
import { SaveReader } from '../../src/core/save/saveReader';
import { readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';

/** The same made-up marks as in `generate.py`. */
const MARKS = {
  isMustBreed: ({ key }: { key: number }) => key % 11 === 0,
  isBlocked: ({ key }: { key: number }) => key % 7 === 0,
};

/** The desktop app says the same things with other words. */
const inOurWords = (why: string) =>
  why
    .replace(/base sum/g, 'stat total')
    .replace(/base stat/g, 'stat')
    .replace(/^Base stat/, 'Stat')
    .replace(/^(Has been on an adventure|Not able to go on an adventure yet)/, 'Retired');

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const expected = readExpected(name);
  // The rules get what the desktop app takes for retired. It knows no kittens.
  const cats = new SaveReader()
    .read(readSample(name))
    .cats.map((cat, i) => ({ ...cat, isRetired: expected.cats[i]?.canAdventure !== true, isKitten: false }));

  it('recommends the same actions, for the same reasons, as the desktop app', () => {
    // The desktop app calls classes by the names used in saves.
    const classes = findAvailableClasses(cats).map((info) => ({ ...info, name: info.id }));
    const groups = recommendActions(cats, classes, MARKS, makeGrader(DEFAULT_THRESHOLDS));
    const rows = ACTIONS.flatMap((action) => groups[action].map(({ cat, why }) => [cat.key, action, why]));
    expect(rows).toEqual(expected.recommendations.map(([key, action, why]) => [key, action, inOurWords(why)]));
  });
});
