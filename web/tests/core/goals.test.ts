import { describe, expect, it } from 'vitest';
import { inheritanceOf } from '../../src/core/breeding/inheritance';
import { Family, familyOf } from '../../src/core/family/family';
import { whyNoKittens } from '../../src/core/genetics/attraction';
import { findGoalPairs } from '../../src/core/planning/goalPairs';
import { rateForGoal } from '../../src/core/planning/goalPoints';
import { DEFAULT_GOALS, type Goal } from '../../src/core/planning/goals';
import { makeWishOdds } from '../../src/core/planning/wishOdds';
import { SaveReader } from '../../src/core/save/saveReader';
import { countTraits, describeTraitKey } from '../../src/core/scoring/catTraits';
import { readSample, SAMPLE_NAMES } from '../golden/samples';
import { makeCat, makeMutation } from './makeCat';

const NO_MARKS = { isMustBreed: () => false, isBlocked: () => false };
const leg = makeMutation({ group: 'legs', id: 401, name: 'Leg 401', slots: ['Left Leg', 'Right Leg'] });

const father = makeCat({ key: 1, name: 'Father', mutations: [leg], disorders: ['Blind'] });
const mother = makeCat({ key: 2, name: 'Mother', gender: 'female', abilities: ['BasicMelee', 'Fireball2', 'Swat'] });
const other = makeCat({ key: 3, name: 'Other', gender: 'female' });

function search(cats: (typeof father)[], goal: Partial<Goal>) {
  const wanted = { ...DEFAULT_GOALS.allRound, ...goal };
  return findGoalPairs({ cats, family: new Family(cats), stimulation: 50, marks: NO_MARKS, goal: wanted, maxRisk: 1 });
}

describe('odds of wished traits', () => {
  it('uses the odds of the game for each kind of trait', () => {
    const wishes = { 'mutation:legs:401': 10, 'disorder:Blind': -10, 'ability:Swat': 5, 'passive:Unknown': 5 };
    const odds = makeWishOdds(wishes, 50)(father, mother, 0);
    expect(odds.get('mutation:legs:401')).toBeCloseTo(0.6);
    expect(odds.get('disorder:Blind')).toBeCloseTo(0.15);
    expect(odds.has('ability:Swat')).toBe(true);
    expect(odds.has('passive:Unknown')).toBe(false);
  });

  it('gives the pair with the best chance of a trait the full strength of the wish', () => {
    const both = makeCat({ key: 6, gender: 'female', mutations: [leg] });
    const pairs = [both, mother].map((b) => ({ a: father, b, inbreeding: 0 }));
    const goal = { stats: [], wishes: { 'mutation:legs:401': 10, 'disorder:Blind': -5 } };
    const [best, other] = rateForGoal(pairs, goal, 50);
    expect(best?.points).toBeCloseTo(10 - 5);
    expect(other?.points).toBeCloseTo(10 * (other?.odds.get('mutation:legs:401') ?? 0) - 5);
  });

  it.each(SAMPLE_NAMES.slice(0, 3))('agrees with the odds shown for a pair in %s', (name) => {
    const { cats } = new SaveReader().read(readSample(name));
    const living = cats.filter((cat) => cat.status !== 'gone');
    const traits = countTraits(living);
    const oddsOf = makeWishOdds(Object.fromEntries(traits.map(({ key }) => [key, 1])), 30);
    const [first] = living;
    for (const cat of living.slice(1)) {
      if (!first) return;
      const { passives, disorders, mutations } = inheritanceOf(first, cat, 30, 0.1);
      const shown = [...passives, ...disorders, ...mutations].reduce((sum, { chance }) => sum + chance, 0);
      const found = [...oddsOf(first, cat, 0.1)].filter(([key]) => /^(passive|disorder|mutation)/.test(key));
      expect(found.reduce((sum, [, chance]) => sum + chance, 0)).toBeCloseTo(shown);
    }
  });
});

describe('pairs for a goal', () => {
  it('only lists pairs that can pass on something wanted', () => {
    const cats = [father, mother, other];
    expect(search(cats, { wishes: { 'ability:Swat': 5 } }).map(({ b }) => b.name)).toEqual(['Mother']);
    expect(search(cats, { wishes: { 'mutation:legs:401': 5 } })).toHaveLength(2);
    expect(search(cats, { wishes: { 'disorder:Blind': -5 } })).toHaveLength(2);
  });

  it('puts pairs strong in the stats that matter first', () => {
    const strong = makeCat({ key: 4, gender: 'female', baseStats: [7, 5, 5, 5, 5, 5, 3] });
    const lucky = makeCat({ key: 5, gender: 'female', baseStats: [3, 5, 5, 5, 5, 5, 7] });
    const best = (goal: Partial<Goal>) => search([father, strong, lucky], goal)[0]?.b;
    expect(best({ stats: ['STR'] })).toBe(strong);
    expect(best({ stats: ['LCK'] })).toBe(lucky);
  });

  it('never suggests cats that cannot have kittens', () => {
    const { cats } = new SaveReader().read(readSample(SAMPLE_NAMES[0] as string));
    const pairs = findGoalPairs({
      cats, family: familyOf(cats), stimulation: 50, marks: NO_MARKS, goal: DEFAULT_GOALS.melee, maxRisk: 0.1,
    });
    expect(pairs.every(({ a, b, risk }) => whyNoKittens(a, b) === null && risk <= 0.1)).toBe(true);
  });
});

describe('describing a trait by its key', () => {
  it.each(SAMPLE_NAMES)('gives the name shown for the cats in %s', (name) => {
    const { cats } = new SaveReader().read(readSample(name));
    for (const { key, name: shown } of countTraits(cats)) expect([key, describeTraitKey(key).name]).toEqual([key, shown]);
  });
});
