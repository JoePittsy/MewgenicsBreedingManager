import { describe, expect, it } from 'vitest';
import type { Cat } from '../../src/core/model/cat';
import { labelMutations } from '../../src/core/mutations/labels';
import { SaveReader } from '../../src/core/save/saveReader';
import { type ExpectedSave, readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';

/** Rewrites a cat in the shape the desktop results are stored in. */
function toExpectedShape(cat: Cat, keys: ReadonlySet<number>): ExpectedSave['cats'][number] {
  const { loverKey, haterKey, mutations, defects, birthDays, ...rest } = cat;
  const known = (key: number | null) => (key !== null && keys.has(key) ? [key] : []);
  return {
    ...rest,
    mutations: labelMutations([...mutations, ...defects]).slice(0, mutations.length),
    defects: labelMutations([...mutations, ...defects]).slice(mutations.length),
    lovers: known(loverKey),
    haters: known(haterKey),
  };
}

function withoutInbreeding(cat: ExpectedSave['cats'][number]) {
  return { ...cat, inbreeding: undefined };
}

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const save = new SaveReader().read(readSample(name));
  const expected = readExpected(name);
  const keys = new Set(save.cats.map((cat) => cat.key));
  const cats = save.cats.map((cat) => toExpectedShape(cat, keys));

  it('reads every cat exactly as the desktop app does', () => {
    expect(save.unreadable.map((cat) => cat.key)).toEqual(expected.unreadable);
    expect(cats.map(withoutInbreeding)).toEqual(expected.cats.map(withoutInbreeding));
  });

  it('calculates the same inbreeding', () => {
    const largestGap = Math.max(...cats.map((cat, i) => Math.abs(cat.inbreeding - (expected.cats[i]?.inbreeding ?? NaN))));
    expect(largestGap).toBeLessThan(1e-12);
  });

  it('reads the same house', () => {
    expect(save.furniture).toEqual(expected.furniture);
    expect(save.unlockedRooms).toEqual(expected.unlockedRooms);
  });
});
