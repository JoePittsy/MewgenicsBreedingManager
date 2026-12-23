import { describe, expect, it } from 'vitest';
import { examineParty } from '../../src/core/adventure/condition';
import { findSets, givesBonus } from '../../src/core/adventure/setBonuses';
import { makeCat } from './makeCat';

const GUTS = ['GutsHeart', 'GutsLiver', 'GutsIntestines'];
const PLAIN = makeCat({});
const PROXY = makeCat({ passives: ['ItemProxy'] });
const BETTER_PROXY = makeCat({ passives: ['Lucky', 'ItemProxy'], passiveTiers: [1, 2] });

/** Lists sets as "Guts 2/3", with a star for those that give their bonus. */
const list = (cat = PLAIN, items: readonly string[] = []) =>
  findSets(cat, items).map(({ name, worn, needed, isActive }) => `${name} ${worn}/${needed}${isActive ? '*' : ''}`);

describe('findSets', () => {
  it('gives a bonus for three pieces, and mentions a set with two', () => {
    expect(list(PLAIN, GUTS)).toEqual(['Guts 3/3*']);
    expect(list(PLAIN, GUTS.slice(1))).toEqual(['Guts 2/3']);
    expect(list(PLAIN, GUTS.slice(2))).toEqual([]);
  });

  it('needs one piece fewer with Item Proxy, and two fewer once it is upgraded', () => {
    expect(list(PROXY, GUTS.slice(1))).toEqual(['Guts 2/2*']);
    expect(list(PROXY, GUTS.slice(2))).toEqual([]);
    expect(list(BETTER_PROXY, GUTS.slice(2))).toEqual(['Guts 1/1*']);
  });

  it('counts the Rune of Perthro towards every set', () => {
    expect(list(PLAIN, [...GUTS.slice(1), 'RuneofPerthro'])).toEqual(['Guts 3/3*']);
    expect(givesBonus('RuneofPerthro', findSets(PLAIN, [...GUTS.slice(1), 'RuneofPerthro']))).toBe(true);
  });

  it('knows which items give a bonus', () => {
    const items = [...GUTS, 'FeatheredCap'];
    expect(items.map((item) => givesBonus(item, findSets(PLAIN, items)))).toEqual([true, true, true, false]);
    expect(givesBonus('GutsHeart', findSets(PLAIN, GUTS.slice(0, 2)))).toBe(false);
  });

  it('adds the stats of a complete set', () => {
    const conWith = (items: string[]) => {
      const member = { key: 0, level: 1, health: null, injuries: [], items, carriedEffects: [], areasCleared: [] };
      const [cat] = examineParty([member], new Map([[0, makeCat({ key: 0 })]]), 0).members;
      return cat?.stats[2] ?? NaN;
    };
    const [heart = NaN, liver = NaN, guts = NaN, none = NaN] = [...GUTS.map((item) => [item]), []].map(conWith);
    expect(conWith(GUTS) - none).toBe(heart + liver + guts - 3 * none + 3);
  });
});
