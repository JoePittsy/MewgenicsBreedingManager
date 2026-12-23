import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS, makeGrader } from '../../src/core/cats/grading';
import type { Cat } from '../../src/core/model/cat';
import type { Save } from '../../src/core/model/save';
import { countTraits, ratedTraitsOf } from '../../src/core/scoring/catTraits';
import type { Condition } from '../../src/core/scoring/conditions';
import { listDetailed, rateHouse } from '../../src/core/scoring/house';
import { DEFAULT_PROFILE, type DetailedSetup, type Rule } from '../../src/core/scoring/setup';
import { isInjured, statsFor } from '../../src/core/scoring/statBasis';
import { makeCat, makeMutation } from './makeCat';

const STATS = [5, 5, 5, 5, 5, 5, 5];

function makeSave(cats: Cat[]): Save {
  return { campaignId: 'test', day: 100, cats, unreadable: [], furniture: [], unlockedRooms: [], adventure: null };
}

function withDetailed(change: Partial<DetailedSetup>) {
  return { ...DEFAULT_PROFILE, detailed: { ...DEFAULT_PROFILE.detailed, ...change } };
}

function namesMatching(cats: Cat[], ...conditions: Condition[]): string[] {
  const profile = withDetailed({ filter: { isOn: true, match: 'all', conditions } });
  return listDetailed(makeSave(cats), profile).map(({ cat }) => cat.name);
}

describe('traits', () => {
  it('counts an upgraded ability as the ability itself, and leaves out basic attacks', () => {
    const cats = [
      makeCat({ key: 1, abilities: ['BasicMelee', 'Purr'] }),
      makeCat({ key: 2, abilities: ['BasicMelee', 'Purr2'] }),
    ];
    const abilities = countTraits(cats).filter(({ kind }) => kind === 'ability');
    expect(abilities.map(({ key, count }) => [key, count])).toEqual([['ability:Purr', 2]]);
  });

  it('counts a mutation on both sides of the body once', () => {
    const mutation = makeMutation({ group: 'legs', id: 401 });
    expect(ratedTraitsOf(makeCat({ mutations: [mutation, mutation] }))).toHaveLength(1);
  });
});

describe('stats to use', () => {
  const cat = makeCat({
    baseStats: STATS,
    totalStats: [7, 5, 5, 5, 5, 5, 4],
    mutations: [makeMutation({ stats: [2, 0, 0, 0, 0, 0, 0] })],
  });

  it('counts a mutation once', () => {
    expect(statsFor(cat, 'birth')[0]).toBe(5);
    expect(statsFor(cat, 'mutated')[0]).toBe(7);
    expect(statsFor(cat, 'now')[0]).toBe(7);
  });

  it('spots an injury', () => {
    expect(isInjured(cat)).toBe(true);
    expect(isInjured(makeCat({ baseStats: STATS, totalStats: STATS }))).toBe(false);
  });
});

describe('scope', () => {
  const cats = [
    makeCat({ key: 1, name: 'In', room: 'Attic', baseStats: [7, 5, 5, 5, 5, 5, 5] }),
    makeCat({ key: 2, name: 'Out', room: 'Floor1_Large', baseStats: [7, 5, 5, 5, 5, 5, 5] }),
  ];
  const sevens = (rooms: string[] | null) =>
    rateHouse(makeSave(cats), { ...DEFAULT_PROFILE, rooms }).all.map(({ findings }) => findings.rareSevens?.reasons[0]?.text);

  it('compares cats with the chosen rooms only', () => {
    expect(sevens(null)).toEqual(['One of 2 cats with a 7 in STR', 'One of 2 cats with a 7 in STR']);
    expect(sevens(['Attic'])).toEqual(['Only cat with a 7 in STR', 'One of 2 cats with a 7 in STR']);
  });

  it('can hide the cats outside it', () => {
    const profile = { ...withDetailed({ hidesOthers: true }), rooms: ['Attic'] };
    expect(listDetailed(makeSave(cats), profile).map(({ cat }) => cat.name)).toEqual(['In']);
  });
});

describe('conditions', () => {
  const cats = [
    makeCat({ key: 1, name: 'A', gender: 'male', baseStats: STATS, disorders: ['Scatological'] }),
    makeCat({ key: 2, name: 'B', gender: 'female', baseStats: [7, 7, 7, 7, 7, 7, 7], passives: ['HardHead'] }),
  ];

  it('compares numbers', () => {
    expect(namesMatching(cats, { kind: 'number', field: 'total', compare: '>', value: 35 })).toEqual(['B']);
    expect(namesMatching(cats, { kind: 'number', field: 'sevens', compare: '=', value: 0 })).toEqual(['A']);
  });

  it('compares choices', () => {
    expect(namesMatching(cats, { kind: 'choice', field: 'sex', is: true, value: 'male' })).toEqual(['A']);
    expect(namesMatching(cats, { kind: 'choice', field: 'sex', is: false, value: 'male' })).toEqual(['B']);
  });

  it('looks for traits', () => {
    const keys = ['disorder:Scatological', 'passive:HardHead'];
    expect(namesMatching(cats, { kind: 'traits', has: 'any', keys })).toEqual(['A', 'B']);
    expect(namesMatching(cats, { kind: 'traits', has: 'all', keys })).toEqual([]);
    expect(namesMatching(cats, { kind: 'traits', has: 'none', keys: ['passive:HardHead'] })).toEqual(['A']);
  });

  it('adds the points of a rule, unless it is off or has no conditions', () => {
    const rule: Rule = {
      id: 'r', name: 'Strong', points: 50, isOn: true, match: 'all',
      conditions: [{ kind: 'number', field: 'STR', compare: '≥', value: 7 }],
    };
    const totalsWith = (changed: Rule[]) =>
      rateHouse(makeSave(cats), withDetailed({ rules: changed })).all.map(({ total }) => total);
    const [a = 0, b = 0] = totalsWith([]);
    expect(totalsWith([rule])).toEqual([a, b + 50]);
    expect(totalsWith([{ ...rule, isOn: false }, { ...rule, id: 's', conditions: [] }])).toEqual([a, b]);
  });
});

describe('limits', () => {
  const cat = makeCat({ key: 1, baseStats: STATS });

  it('can go by the score instead of the stats', () => {
    const limits = { ...DEFAULT_THRESHOLDS, source: 'score' } as const;
    const good = makeGrader(limits, new Map([[1, 25]]));
    expect([good.isExceptional(cat), good.describeExceptional(cat)]).toEqual([true, 'exceptional (score 25.0)']);
    expect(makeGrader(limits, new Map([[1, -6]])).donationReasons(cat)).toEqual(['score -6.0']);
  });

  it('goes by the stats of a cat without a score', () => {
    const limits = { ...DEFAULT_THRESHOLDS, source: 'score', exceptionalTotal: 35 } as const;
    expect(makeGrader(limits, new Map()).isExceptional(cat)).toBe(true);
  });
});
