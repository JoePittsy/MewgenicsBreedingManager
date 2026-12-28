import { describe, expect, it } from 'vitest';
import { ageOf } from '../../src/core/cats/age';
import type { Cat, Mutation } from '../../src/core/model/cat';
import { SaveReader } from '../../src/core/save/saveReader';
import { type ExpectedSave, readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';

function describeMutations(mutations: readonly Mutation[]): string[] {
  return mutations.map(({ slots, id }) => `${slots.join(' / ')} ${id}`);
}

/** Rewrites a cat in the shape the desktop results are stored in. */
function toExpectedShape(cat: Cat, keys: ReadonlySet<number>, today: number): ExpectedSave['cats'][number] {
  const { loverKey, haterKey, mutations, defects, birthDay, ...shared } = cat;
  // The desktop app does not use these, or not in the same way.
  const { sameSexAttraction, loverAffinity, fertility, look, isRetired, isKitten, ...rest } = shared;
  const known = (key: number | null) => (key !== null && keys.has(key) ? [key] : []);
  return {
    ...rest,
    age: ageOf(cat, today),
    mutations: describeMutations(mutations),
    defects: describeMutations(defects),
    lovers: known(loverKey),
    haters: known(haterKey),
  };
}

type ExpectedCat = ExpectedSave['cats'][number];

function withoutInbreeding(cat: ExpectedCat) {
  return { ...cat, inbreeding: undefined };
}

/** Some cats' data is a byte longer than the desktop app expects, so it misses their class and when they lived. */
function correct(expected: ExpectedCat, { className, birthDay, age, deathDay }: ExpectedCat & { birthDay: number }) {
  const isMisread = expected.className === '' && className !== '';
  // It guesses who is retired from their stats and abilities, and sends kittens on adventures.
  const { hasAdventured, canAdventure, ...known } = expected;
  return {
    ...known,
    className: isMisread ? className : expected.className,
    deathDay: expected.deathDay ?? deathDay,
    // It also takes the first strays, who were born before day 0, to be younger than they are.
    age: birthDay < 0 || age === null ? age : expected.age,
  };
}

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const save = new SaveReader().read(readSample(name));
  const expected = readExpected(name);
  const keys = new Set(save.cats.map((cat) => cat.key));
  const cats = save.cats.map((cat) => toExpectedShape(cat, keys, save.day));
  const corrected = expected.cats.map((cat, i) =>
    correct(cat, { ...(cats[i] as ExpectedCat), birthDay: save.cats[i]?.birthDay ?? 0 }),
  );

  it('finds sensible values for what the desktop app does not read', () => {
    for (const { fertility, loverKey, loverAffinity } of save.cats) {
      expect(fertility).toBeGreaterThanOrEqual(1);
      expect(fertility).toBeLessThanOrEqual(1.25);
      if (loverKey === null) expect(loverAffinity).toBe(0);
    }
  });

  it('knows when every cat was born', () => {
    expect(save.cats.filter(({ birthDay }) => birthDay === null || birthDay > save.day)).toEqual([]);
  });

  it('reads every cat exactly as the desktop app does', () => {
    expect(save.unreadable.map((cat) => cat.key)).toEqual(expected.unreadable);
    expect(cats.map(withoutInbreeding)).toEqual(corrected.map(withoutInbreeding));
  });

  it('calculates the same inbreeding', () => {
    const largestGap = Math.max(...cats.map((cat, i) => Math.abs(cat.inbreeding - (expected.cats[i]?.inbreeding ?? NaN))));
    expect(largestGap).toBeLessThan(1e-12);
  });

  it('reads the same house', () => {
    expect(save.furniture).toEqual(expected.furniture);
    // Only which rooms are unlocked matters. The two apps list them in a different order.
    expect([...save.unlockedRooms].sort()).toEqual([...expected.unlockedRooms].sort());
  });
});
