import { describe, expect, it } from 'vitest';
import { findNewestCats } from '../../src/core/today/newestCats';
import { makeCat } from './makeCat';

const TODAY = 50;
const born = (key: number, age: number, stat: number, generation = 1) =>
  makeCat({ key, birthDays: [TODAY - age], generation, baseStats: Array<number>(7).fill(stat) });

describe('findNewestCats', () => {
  it('lists the kittens born last night, best stats first', () => {
    const found = findNewestCats([born(1, 1, 4), born(2, 1, 6), born(3, 2, 7)], TODAY, 6);
    expect(found.isNew).toBe(true);
    expect(found.cats.map(({ key }) => key)).toEqual([2, 1]);
  });

  it('does not take a stray for a kitten', () => {
    expect(findNewestCats([born(1, 1, 5, 0)], TODAY, 6).isNew).toBe(false);
  });

  it('lists a few of the youngest cats after a quiet night', () => {
    const found = findNewestCats([born(1, 9, 5), born(2, 3, 5), born(3, 5, 5)], TODAY, 2);
    expect(found).toMatchObject({ isNew: false, cats: [{ key: 2 }, { key: 3 }] });
  });

  it('leaves out cats that are gone', () => {
    expect(findNewestCats([{ ...born(1, 1, 5), status: 'gone' }], TODAY, 6).cats).toEqual([]);
  });
});
