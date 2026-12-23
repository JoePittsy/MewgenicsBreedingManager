import { describe, expect, it } from 'vitest';
import { describeEffect, describeInjuries, describeItems } from '../../src/core/adventure/belongings';
import { examineParty } from '../../src/core/adventure/condition';
import { adviseRoute, isChoosingRoute } from '../../src/core/adventure/routes';
import type { Adventure, PartyMember } from '../../src/core/model/adventure';
import type { Cat } from '../../src/core/model/cat';
import { makeCat } from './makeCat';

/** A party of ordinary cats, one for each set of changes. */
function examine(changes: { cat?: Partial<Cat>; member?: Partial<PartyMember> }[], lost = 0) {
  const members = changes.map(({ member }, key): PartyMember => {
    return { key, level: 1, health: null, injuries: [], items: [], carriedEffects: [], areasCleared: [], ...member };
  });
  const cats = changes.map(({ cat }, key) => makeCat({ key, ...cat }));
  return examineParty(members, new Map(cats.map((cat) => [cat.key, cat])), lost);
}

const four = (cat: Partial<Cat> = {}, health: number | null = null) => Array(4).fill({ cat, member: { health } });

describe('examineParty', () => {
  it('works out health from CON, with class, passives and items added', () => {
    const [cat] = examine([{ cat: { className: 'Medic', passives: ['Lucky'] }, member: { items: ['FeatheredCap'] } }]).members;
    expect(cat?.stats[6]).toBe(9);
    expect(cat?.stats[4]).toBe(8); // The class takes one off again.
    expect(cat?.maxHealth).toBe(4 * (cat?.stats[2] ?? NaN));
    expect(cat?.health).toBe(cat?.maxHealth);
  });

  it('gives upgraded passives their better stats', () => {
    const [cat] = examine([{ cat: { passives: ['Lucky'], passiveTiers: [2] } }]).members;
    expect(cat?.stats[6]).toBe(12);
  });

  it('never shows more health than a cat can have', () => {
    expect(examine([{ member: { health: 30 } }]).members[0]).toMatchObject({ health: 30, maxHealth: 30 });
  });

  it('sums up how the party is doing', () => {
    const hurt = { member: { health: 3 } };
    expect(examine([{}, {}, {}, {}]).outlook).toBe('good');
    expect(examine([{}, {}, {}, hurt]).outlook).toBe('mixed');
    expect(examine([{}, {}, {}], 1).outlook).toBe('mixed');
    expect(examine([{}, {}, hurt, hurt]).outlook).toBe('bad');
    expect(examine([{}, hurt], 2).outlook).toBe('bad');
  });
});

describe('adviseRoute', () => {
  it('sends a battered party the easier way, and says why', () => {
    const advice = adviseRoute(examine(four({}, 6)));
    expect(advice).toMatchObject({ best: { id: 'caves' }, isClear: true });
    expect(advice?.reasons[0]).toMatchObject({ kind: 'hurt', cats: { length: 4 } });
  });

  it('sends a healthy party with Holy abilities to the Boneyard', () => {
    const advice = adviseRoute(examine(four({ abilities: ['BasicMedicRanged'] })));
    expect(advice).toMatchObject({ best: { id: 'boneyard' }, isClear: true });
    expect(advice?.reasons.map(({ kind }) => kind)).toEqual(['holy']);
  });

  it('weighs one against the other', () => {
    const advice = adviseRoute(examine([{ cat: { abilities: ['BasicMedicRanged'] }, member: { health: 5 } }, ...four({}, 5).slice(1)]));
    expect(advice?.best.id).toBe('caves');
    expect(advice?.against.map(({ kind }) => kind)).toEqual(['holy']);
  });

  it('prefers the easier way when there is little in it', () => {
    expect(adviseRoute(examine(four()))).toMatchObject({ best: { id: 'caves' }, isClear: false, reasons: [] });
  });

  it('only comes up at the crossroads, once both ways are unlocked', () => {
    const at = (area: string, hasBothRoutes: boolean) => isChoosingRoute({ area, hasBothRoutes } as Adventure);
    expect([at('alley', true), at('alley', false), at('sewers', true)]).toEqual([true, false, false]);
  });
});

describe('belongings', () => {
  it('names items, and counts those there are several of', () => {
    const items = describeItems(['Lard', 'FeatheredCap', 'Lard', 'MadeUpThing']);
    expect(items.map(({ name }) => name)).toEqual(['Big Bucket of Lard ×2', 'Feathered Cap', 'Made Up Thing']);
    expect(items[1]?.effect).toBe('+4 SPD');
  });

  it('names injuries', () => {
    expect(describeInjuries([5, 5])).toEqual([{ name: 'Broken Leg ×2', effect: '-1 SPD' }]);
    expect(describeInjuries([99])).toEqual([{ name: 'Injury', effect: '' }]);
  });

  it('puts effects in words', () => {
    expect(['Fear 1', 'AddStartingMana 5', 'Address 2', 'HolyShield'].map(describeEffect)).toEqual([
      'Fear 1',
      '+5 Starting Mana',
      'Address 2',
      'Holy Shield',
    ]);
  });
});
