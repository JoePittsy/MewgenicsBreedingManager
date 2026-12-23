import { describe, expect, it } from 'vitest';
import { describeEffect, describeInjuries, describeItems } from '../../src/core/adventure/belongings';
import { examineParty, type PartyCondition } from '../../src/core/adventure/condition';
import { adviseRoute, findRouteTaken, isChoosingRoute } from '../../src/core/adventure/routes';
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
  const HOLY = { abilities: ['BasicMedicRanged'] };
  /** What speaks for a route, against it, or both ways. */
  const marksOf = (advice: ReturnType<typeof adviseRoute>) =>
    advice?.reasons.map(({ kind, favours, size }) => {
      const sign = favours === advice.best ? '+' : '-';
      return `${favours ? sign.repeat(size) : '~'} ${kind}`;
    });
  /** Advice for a player who has finished both ways with every class. */
  const advise = (party: PartyCondition) => adviseRoute(party, { caves: [''], boneyard: [''] });

  it('sends a battered party the easier way, and says why', () => {
    const advice = advise(examine(four({}, 6)));
    expect(advice).toMatchObject({ best: { id: 'caves' }, isClear: true });
    expect(marksOf(advice)).toEqual(['+++ hurt', '+ hard']);
  });

  it('sends a healthy party with Holy abilities to the Boneyard', () => {
    const advice = advise(examine(four(HOLY)));
    expect(advice).toMatchObject({ best: { id: 'boneyard' }, isClear: true });
    expect(marksOf(advice)).toEqual(['+++ holy', '- hard']);
  });

  it('weighs one against the other', () => {
    const advice = advise(examine([{ cat: HOLY, member: { health: 5 } }, ...four({}, 5).slice(1)]));
    expect(advice?.best.id).toBe('caves');
    expect(marksOf(advice)?.at(-1)).toMatch(/^-+ holy$/);
  });

  it('prefers the easier way when nothing speaks for either', () => {
    const advice = advise(examine(four()));
    expect(advice).toMatchObject({ best: { id: 'caves' }, isClear: false });
    expect(marksOf(advice)).toEqual(['+ hard']);
  });

  it('only comes up at the crossroads, once both ways are unlocked', () => {
    const at = (area: string, hasBothRoutes: boolean) => isChoosingRoute({ area, hasBothRoutes } as Adventure);
    expect([at('alley', true), at('alley', false), at('sewers', true)]).toEqual([true, false, false]);
  });

  it('knows which way was taken, but not before both are unlocked', () => {
    const at = (area: string, hasBothRoutes = true) => findRouteTaken({ area, hasBothRoutes } as Adventure)?.id;
    expect([at('sewers'), at('junkyard')]).toEqual(['caves', 'boneyard']);
    expect([at('alley'), at('caves'), at('sewers', false)]).toEqual([undefined, undefined, undefined]);
  });

  describe('with a way that the player has yet to finish with a class', () => {
    const party = (health: number | null) =>
      examine(['Fighter', 'Fighter', 'Mage', 'Thief'].map((className) => ({ cat: { className }, member: { health } })));
    const caves = ['Fighter', 'Mage', 'Thief'];

    it('sends a party in good shape there, even if it is the harder one', () => {
      const advice = adviseRoute(party(null), { caves, boneyard: ['Fighter', 'Thief'] });
      expect(advice).toMatchObject({ best: { id: 'boneyard' }, isClear: true });
      expect(marksOf(advice)).toEqual(['++ new', '- hard']);
      expect(advice?.reasons[0]?.cats).toMatchObject([{ className: 'Mage' }]);
    });

    it('counts each class once', () => {
      const advice = adviseRoute(party(null), { caves, boneyard: [] });
      expect(advice?.reasons[0]?.cats.map((cat) => cat.className)).toEqual(caves);
    });

    it('does not send a battered party the harder way, but does mention it', () => {
      const advice = adviseRoute(party(5), { caves, boneyard: [] });
      expect(advice?.best.id).toBe('caves');
      expect(marksOf(advice)?.at(-1)).toBe('- new');
    });

    it('sends any party the easier way if that is the one', () => {
      for (const health of [null, 12, 5]) {
        const advice = adviseRoute(party(health), { caves: ['Mage'], boneyard: caves });
        expect(advice?.best.id).toBe('caves');
        expect(marksOf(advice)).toContain('+++ new');
      }
    });

    it('goes both ways if neither is finished', () => {
      const advice = adviseRoute(party(null), { caves: [], boneyard: [] });
      expect(marksOf(advice)).toEqual(['+ hard', '~ new']);
      expect(advice?.reasons[1]?.cats).toHaveLength(3);
    });
  });
});

describe('belongings', () => {
  it('names items, and counts those there are several of', () => {
    const items = describeItems(['Lard', 'FeatheredCap', 'Lard', 'MadeUpThing']);
    expect(items.map(({ name }) => name)).toEqual(['Big Bucket of Lard ×2', 'Feathered Cap', 'Made Up Thing']);
    expect(items[1]?.effect).toBe('+4 SPD');
  });

  it('fills in the numbers that the game leaves open', () => {
    expect(describeItems(['FoodMedium', 'NuclearKnife']).map(({ effect }) => effect)).toEqual([
      'Use: Heal 12 HP.',
      expect.stringContaining('damage = charges (X)'),
    ]);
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
