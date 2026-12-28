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

/** What the desktop app says, and how the site puts it. */
const OUR_WORDS: readonly (readonly [RegExp, string])[] = [
  [/ \((base sum|fit) [\d.]+\)/, ''],
  [/Marked must breed/, 'Must breed'],
  [/Exceptional breeder/, `Stat total ${DEFAULT_THRESHOLDS.exceptionalTotal} or more`],
  [/One of your best (male|female) breeders/, 'Among your best $1s'],
  [/Breeding stock: among/, 'Among'],
  [/Base stat total is only/i, 'Stat total only'],
  [/Best base stat is only/i, 'No stat above'],
  [/Best fit as/, 'Best as'],
  [/would otherwise be a donation candidate/, 'otherwise donate'],
  [/Spare for a later adventure/, 'Can adventure'],
  [/Has been on an adventure|Not able to go on an adventure yet/, 'Retired'],
  [/excluded from breeding/, "marked don't breed"],
];

const inOurWords = (why: string) => {
  const reasons = why.split('; ').map((reason) => OUR_WORDS.reduce((text, [theirs, ours]) => text.replace(theirs, ours), reason));
  return reasons.map((reason, i) => (i === 0 ? reason : reason.charAt(0).toLowerCase() + reason.slice(1))).join(', ');
};

/** The desktop app also says how well a cat suits its class. */
const fitIn = (why: string) => Number(/\(fit ([\d.]+)\)/.exec(why)?.[1] ?? 0);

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
    const rows = ACTIONS.flatMap((action) => groups[action].map(({ cat, why, fit }) => [cat.key, action, why, fit?.score ?? 0]));
    expect(rows).toEqual(expected.recommendations.map(([key, action, why]) => [key, action, inOurWords(why), fitIn(why)]));
  });
});
