import { describe, expect, it } from 'vitest';
import { SaveReader } from '../../src/core/save/saveReader';
import { applyChanges, byKey, findChanges } from '../../src/worker/changes';
import { readSample } from '../golden/samples';

const read = (name: string) => new SaveReader().read(readSample(name));

describe('sending only the changes', () => {
  it.each([
    ['27cats.sav', '202cats.sav'],
    ['202cats.sav', '27cats.sav'],
    ['4000cats.sav', '4000cats new.sav'],
    ['50.sav', '7 cats.sav'],
  ])('rebuilds %s followed by %s exactly', (earlier, later) => {
    const before = byKey(read(earlier).cats);
    const after = read(later);
    expect(applyChanges(findChanges(after, before), before)).toEqual(after);
  });

  it('sends nothing for cats that stayed the same, and keeps their objects', () => {
    const reader = new SaveReader();
    const before = byKey(reader.read(readSample('4000cats.sav')).cats);
    const changes = findChanges(reader.read(readSample('4000cats new.sav')), before);
    expect(changes.changed.length).toBeLessThan(300);

    const changedKeys = new Set(changes.changed.map((cat) => cat.key));
    const { cats } = applyChanges(changes, before);
    expect(cats.every((cat) => changedKeys.has(cat.key) || cat === before.get(cat.key))).toBe(true);
  });
});
