import { describe, expect, it } from 'vitest';
import { findCouples } from '../../src/core/breeding/couples';
import { findPairs, sortPairs } from '../../src/core/breeding/findPairs';
import { Family } from '../../src/core/family/family';
import { findAncestors, findDescendants } from '../../src/core/family/relatives';
import { groupFurniture } from '../../src/core/house/furniture';
import { bestNursery, pairConditions, summariseRooms } from '../../src/core/house/roomStats';
import type { Cat } from '../../src/core/model/cat';
import type { Save } from '../../src/core/model/save';
import type { BreedingMarks } from '../../src/core/recommendations/keepers';
import { makeCat } from './makeCat';

const father = makeCat({ key: 1, name: 'Father', baseStats: [7, 7, 7, 7, 7, 7, 7] });
const mother = makeCat({ key: 2, name: 'Mother', gender: 'female' });
const son = makeCat({ key: 3, name: 'Son', parents: [1, 2] });
const stray = makeCat({ key: 4, name: 'Stray', gender: 'female' });
const lost = makeCat({ key: 5, name: 'Lost', gender: 'female', status: 'gone' });
const CATS = [mother, father, son, stray, lost];
const NO_MARKS: BreedingMarks = { isMustBreed: () => false, isBlocked: () => false };

function find(focus: Cat | null, marks = NO_MARKS) {
  const search = { cats: CATS, focus, family: new Family(CATS), stimulation: 0, marks };
  return sortPairs(findPairs(search), 'best', marks).map(({ a, b }) => `${a.name} + ${b.name}`);
}

describe('findPairs', () => {
  it('pairs up the whole house, father first, without close family or gone cats', () => {
    expect(find(null)).toHaveLength(3);
    expect(find(null)).toEqual(expect.arrayContaining(['Father + Mother', 'Father + Stray', 'Son + Stray']));
  });

  it('finds partners for one cat, keeping it first', () => {
    expect(find(stray)).toEqual(expect.arrayContaining(['Stray + Father', 'Stray + Son']));
  });

  it('leaves out blocked cats and puts those that must breed first', () => {
    expect(find(null, { ...NO_MARKS, isBlocked: (cat) => cat === father })).toEqual(['Son + Stray']);
    expect(find(null, { ...NO_MARKS, isMustBreed: (cat) => cat === son })[0]).toBe('Son + Stray');
  });
});

describe('Family', () => {
  it('knows how inbred kittens would be, and why', () => {
    const daughter = makeCat({ key: 6, gender: 'female', parents: [1, 2] });
    const family = new Family([...CATS, daughter]);
    expect(family.inbreedingOfKittens(son, daughter)).toBe(0.25);
    expect(family.sharedAncestors(son, daughter)).toEqual({ cats: expect.arrayContaining([father, mother]) as Cat[], recent: 2 });
    expect(family.sharedAncestors(son, stray)).toEqual({ cats: [], recent: 0 });
  });
});

it('lists couples once, mutual ones first, and says who lives apart', () => {
  const cats = [
    makeCat({ key: 1, name: 'A', loverKey: 3 }),
    makeCat({ key: 2, name: 'B', loverKey: 3 }),
    makeCat({ key: 3, name: 'C', loverKey: 2, room: 'Floor1_Small' }),
    makeCat({ key: 4, name: 'D', loverKey: 1, status: 'gone' }),
  ];
  const couples = findCouples(new Map(cats.map((cat) => [cat.key, cat])));
  expect(couples.map(({ lover, loved, isMutual, livesTogether }) => [lover.name, loved.name, isMutual, livesTogether])).toEqual([
    ['B', 'C', true, false],
    ['A', 'C', false, false],
  ]);
});

describe('room stats', () => {
  const house: Pick<Save, 'cats' | 'furniture' | 'unlockedRooms'> = {
    cats: Array.from({ length: 6 }, (_, key) => makeCat({ key })),
    furniture: [
      { key: 1, name: 'special_comfortidol', room: 'Attic' },
      { key: 2, name: 'poop', room: 'Attic' },
      { key: 3, name: 'special_stimulationidol', room: 'Floor1_Small' },
      { key: 4, name: 'special_comfortidol', room: '' },
    ],
    unlockedRooms: ['Attic', 'Floor1_Small'],
  };

  it('add up the furniture and take off comfort for crowding', () => {
    const [attic] = summariseRooms(house);
    expect(attic).toMatchObject({ room: 'Attic', cats: 6, furniture: 2, crowding: 2, stats: { comfort: 1, health: -2 } });
    expect(pairConditions(attic as NonNullable<typeof attic>).comfort).toBe(3);
  });

  it('pick the most stimulating room for breeding', () => {
    expect(bestNursery(summariseRooms(house))?.room).toBe('Floor1_Small');
  });
});

describe('relatives', () => {
  const cats = [
    makeCat({ key: 1, children: [3, 4] }),
    makeCat({ key: 2, children: [3] }),
    makeCat({ key: 3, parents: [1, 2], children: [4] }),
    makeCat({ key: 4, parents: [3, 1] }),
  ];
  const byKey = new Map(cats.map((cat) => [cat.key, cat]));
  const keysOf = (generations: Cat[][]) => generations.map((generation) => generation.map(({ key }) => key));

  it('lists each ancestor once, in its closest generation', () => {
    expect(keysOf(findAncestors(cats[3] as Cat, byKey))).toEqual([[3, 1], [2]]);
  });

  it('lists children and then grandchildren', () => {
    expect(keysOf(findDescendants(cats[1] as Cat, byKey))).toEqual([[3], [4]]);
    expect(findDescendants(cats[3] as Cat, byKey)).toEqual([]);
  });
});

it('counts identical furniture in each room together', () => {
  const items = ['Attic', 'Attic', ''].map((room, key) => ({ key, name: 'poop', room }));
  expect(groupFurniture(items).map(({ info, room, count }) => [info.name, room, count])).toEqual([
    ['Poop', 'Attic', 2],
    ['Poop', '', 1],
  ]);
});
