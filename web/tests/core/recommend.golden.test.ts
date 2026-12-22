import { describe, expect, it } from 'vitest';
import { findAvailableClasses } from '../../src/core/adventure/classFit';
import { isPossiblePair } from '../../src/core/genetics/compatibility';
import { ACTIONS, recommendActions } from '../../src/core/recommendations/recommend';
import { SaveReader } from '../../src/core/save/saveReader';
import { readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';

/** The same made-up marks as in `generate.py`. */
const MARKS = {
  isMustBreed: ({ key }: { key: number }) => key % 11 === 0,
  isBlocked: ({ key }: { key: number }) => key % 7 === 0,
};

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const { cats } = new SaveReader().read(readSample(name));
  const expected = readExpected(name);

  it('recommends the same actions, for the same reasons, as the desktop app', () => {
    // The desktop app calls classes by the names used in saves.
    const classes = findAvailableClasses(cats).map((info) => ({ ...info, name: info.id }));
    const groups = recommendActions(cats, classes, MARKS);
    const rows = ACTIONS.flatMap((action) => groups[action].map(({ cat, why }) => [cat.key, action, why]));
    expect(rows).toEqual(expected.recommendations);
  });

  it('allows the same breeding pairs', () => {
    const living = cats.filter((cat) => cat.status !== 'gone');
    const rows = living
      .filter((_, i) => i % 5 === 0)
      .map((cat) => {
        const partners = living.filter((other) => isPossiblePair(cat, other)).map((other) => other.key);
        return [cat.key, partners.length, partners.reduce((sum, key) => sum + key, 0)];
      });
    expect(rows).toEqual(expected.pairs);
  });
});
