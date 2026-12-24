import { describe, expect, it } from 'vitest';
import { traitsOf } from '../../src/core/cats/traits';
import { className } from '../../src/core/gameData/classes';
import type { Cat, Mutation } from '../../src/core/model/cat';
import { labelMutations } from '../../src/core/mutations/labels';

function makeCat(traits: Partial<Cat>): Cat {
  return { abilities: [], passives: [], passiveTiers: [], disorders: [], mutations: [], defects: [], ...traits } as unknown as Cat;
}

function makeMutation(name: string, slots: string[]): Mutation {
  return { group: '', id: 0, name, effect: '', stats: null, slots, isDefect: false };
}

describe('traitsOf', () => {
  it('describes an ability and its upgraded version', () => {
    const { abilities } = traitsOf(makeCat({ abilities: ['Block', 'Block2'] }));
    expect(abilities).toMatchObject([
      { name: 'Block', effect: 'Gain +2 Shield.' },
      { name: 'Block+', effect: 'Gain +5 Shield.' },
    ]);
  });

  it('knows what each version of an ability costs', () => {
    const { abilities } = traitsOf(makeCat({ abilities: ['DumbMove', 'DumbMove2'] }));
    expect(abilities.map(({ wiki }) => wiki)).toMatchObject([
      { className: 'Fighter', mana: '3' },
      { className: 'Fighter', mana: '1' },
    ]);
  });

  it('uses the upgraded text of a passive by its level', () => {
    const { passives } = traitsOf(makeCat({ passives: ['Lucky', 'Lucky'], passiveTiers: [1, 2] }));
    expect(passives).toMatchObject([
      { name: 'Lucky', effect: '+4 LCK' },
      { name: 'Lucky+', effect: '+7 LCK' },
    ]);
  });

  it('keeps an ability apart from a passive with the same id', () => {
    const { abilities, passives } = traitsOf(makeCat({ abilities: ['Protection'], passives: ['Protection'], passiveTiers: [1] }));
    expect(abilities[0]?.effect).not.toBe(passives[0]?.effect);
  });

  it('makes a readable name for anything the game has added since', () => {
    expect(traitsOf(makeCat({ abilities: ['BrandNewMove'] })).abilities).toEqual([{ name: 'Brand New Move', effect: '' }]);
  });
});

describe('labelMutations', () => {
  it('names the body part only when the name is not enough', () => {
    const labels = labelMutations([
      makeMutation('Rock Bod', ['Body']),
      makeMutation('Leg 401', ['Left Leg']),
      makeMutation('Leg 401', ['Right Leg']),
    ]);
    expect(labels).toEqual(['Rock Bod', 'Leg 401 (Left Leg)', 'Leg 401 (Right Leg)']);
  });
});

it('shows classes by the names the game uses', () => {
  expect([className('Medic'), className('Colorless'), className('Fighter'), className('')]).toEqual([
    'Cleric',
    'Collarless',
    'Fighter',
    '',
  ]);
});
