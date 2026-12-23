import { describe, expect, it } from 'vitest';
import { adviseHomeward } from '../../src/core/adventure/homeward';
import { ACT_ONE, makeOuting, marksOf, type OutingChanges } from './makeOuting';

/** Takes the keys of cats worth breeding as well. */
function advise({ keepers = [], ...changes }: OutingChanges & { keepers?: number[] } = {}) {
  const { party, adventure } = makeOuting(changes);
  return adviseHomeward(party, adventure, ({ key }) => keepers.includes(key));
}

describe('adviseHomeward', () => {
  it('sends a party in good shape on', () => {
    const advice = advise();
    expect(advice).toMatchObject({ isYes: true, isClear: true, ways: [{ id: 'caves' }] });
    expect(marksOf(advice)).toEqual(['+++ health']);
  });

  it('sends a battered party home, and says what it would lose', () => {
    const advice = advise({ health: [2, 3, 18], coins: 60, food: 20, backpack: ['Lard'], keepers: [1] });
    expect(advice).toMatchObject({ isYes: false, isClear: true });
    expect(marksOf(advice)).toEqual(['+++ critical', '++ health', '++ keeper', '++ haul', '++ small', '- healing']);
    expect(advice?.reasons[0]?.cats.map(({ key }) => key)).toEqual([0, 1]);
  });

  it('goes on for classes that have yet to finish what is ahead, unless the party is in no state to', () => {
    const finishedWith = { caves: ['Medic'] };
    const middling = advise({ health: [12, 12, 12, 12], finishedWith });
    expect(middling).toMatchObject({ isYes: true, goals: [{ id: 'caves' }] });
    expect(middling?.reasons[0]?.cats.map(({ className }) => className)).toEqual(['Fighter', 'Hunter', 'Mage']);
    expect(advise({ health: [12, 12, 12, 12] })?.isClear).toBe(false);
    expect(advise({ health: [6, 6, 6, 6], finishedWith })?.isYes).toBe(false);
  });

  it('sends two cats home, even in good health with healing and something left to finish', () => {
    const pair = { coins: 21, food: 61, backpack: ['FoodMedium', 'FoodMedium'], finishedWith: { caves: ['Hunter'] } };
    const advice = advise({ ...pair, health: [16, 16] });
    expect(advice).toMatchObject({ isYes: false, isClear: true });
    expect(marksOf(advice)).toEqual(['+++ small', '+ haul', '- new', '- healing', '--- health']);
    expect(advise({ ...pair, health: [null, null] })?.isYes).toBe(false);
    expect(advise({ ...pair, health: [16, 16, 16] })?.isYes).toBe(true);
  });

  it('gives away nothing that the player has yet to open up', () => {
    expect(advise({ area: 'caves' })).toBeNull();
    expect(advise({ unlocked: ['alley', 'sewers'] })).toBeNull();
    expect(advise({ area: 'alley', unlocked: ['alley', 'sewers'] })).toMatchObject({ ways: [{ id: 'sewers' }], goals: [] });
  });

  it('mentions gear before the last chapter, and has nothing to say in it', () => {
    const unlocked = [...ACT_ONE, 'meatworld'];
    expect(marksOf(advise({ area: 'caves', unlocked, backpack: ['Lard'] }))).toContain('- gear');
    expect(marksOf(advise({ area: 'sewers', unlocked, backpack: ['Lard'] }))).not.toContain('- gear');
    expect(advise({ area: 'meatworld', unlocked })).toBeNull();
  });

  it('looks at every way on when there are several', () => {
    const advice = advise({ area: 'desert', unlocked: ['desert', 'bunker', 'crater'], finishedWith: {} });
    expect(advice).toMatchObject({ isYes: true, goals: [] });
  });
});
