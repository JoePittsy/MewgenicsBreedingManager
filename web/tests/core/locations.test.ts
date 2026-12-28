import { expect, it } from 'vitest';
import { readAdventurers } from '../../src/core/save/locations';

/** What a save has on a party: a version, then how many cats there are and the key of each. */
function makeParty(count: number, keys: readonly number[]): Uint8Array {
  const view = new DataView(new ArrayBuffer(12 + 8 * keys.length));
  view.setUint32(0, 5, true);
  view.setUint32(4, count, true);
  keys.forEach((key, i) => view.setUint32(12 + 8 * i, key, true));
  return new Uint8Array(view.buffer);
}

it('knows which cats are out on an adventure', () => {
  expect([...readAdventurers(makeParty(2, [12, 51]))]).toEqual([12, 51]);
});

it('copes with nobody out, and with a list that is cut short', () => {
  expect(readAdventurers(undefined).size).toBe(0);
  expect(readAdventurers(makeParty(0, [])).size).toBe(0);
  expect([...readAdventurers(makeParty(3, [12]))]).toEqual([12]);
});
