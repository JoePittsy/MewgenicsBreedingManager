import { describe, expect, it } from 'vitest';
import { examineParty } from '../../src/core/adventure/condition';
import { adviseHomeward } from '../../src/core/adventure/homeward';
import type { Adventure, PartyMember } from '../../src/core/model/adventure';
import { makeCat } from './makeCat';

const CLASSES = ['Fighter', 'Hunter', 'Mage', 'Medic'];
const ACT_ONE = ['alley', 'sewers', 'junkyard', 'caves', 'boneyard'];

interface Case extends Partial<Adventure> {
  /** Health of each cat, or null for all of it. */
  health?: (number | null)[];
  isCleared?: boolean;
  /** Keys of cats worth breeding. */
  keepers?: number[];
}

/** Advice for a party in the Sewers that has finished everything before and carries nothing, unless told otherwise. */
function advise({ health = [null, null, null, null], isCleared = true, keepers = [], ...changes }: Case = {}) {
  const adventure: Adventure = {
    ...{ teamName: '', area: 'sewers', lost: [], coins: 0, food: 0, furnitureBoxes: 0, backpack: [] },
    ...{ party: [], unlocked: ACT_ONE, finishedWith: { caves: CLASSES, boneyard: CLASSES, meatworld: CLASSES } },
    ...changes,
  };
  const members = health.map((left, key): PartyMember => {
    const areasCleared = isCleared ? [adventure.area] : [];
    return { key, level: 1, health: left, injuries: [], items: [], carriedEffects: [], areasCleared };
  });
  const cats = health.map((_, key) => makeCat({ key, className: CLASSES[key] }));
  const party = examineParty(members, new Map(cats.map((cat) => [cat.key, cat])), 0);
  return adviseHomeward(party, adventure, ({ key }) => keepers.includes(key));
}

const marksOf = (advice: ReturnType<typeof advise>) =>
  advice?.reasons.map(({ kind, isFor, size }) => `${(isFor ? '+' : '-').repeat(size)} ${kind}`);

describe('adviseHomeward', () => {
  it('sends a party in good shape on', () => {
    const advice = advise();
    expect(advice).toMatchObject({ shouldCarryOn: true, isClear: true, isTime: true, next: { id: 'caves' } });
    expect(marksOf(advice)).toEqual(['+++ health']);
  });

  it('sends a battered party home, and says what it would lose', () => {
    const advice = advise({ health: [2, 3, 18], coins: 60, food: 20, backpack: ['Lard'], keepers: [1] });
    expect(advice).toMatchObject({ shouldCarryOn: false, isClear: true, healing: [{ id: 'Lard' }] });
    expect(marksOf(advice)).toEqual(['+++ critical', '++ health', '++ keeper', '++ haul', '+ small', '- healing']);
    expect(advice?.reasons[0]?.cats.map(({ key }) => key)).toEqual([0, 1]);
  });

  it('goes on for classes that have yet to finish what is ahead, unless the party is in no state to', () => {
    const finishedWith = { caves: ['Medic'] };
    const middling = advise({ health: [12, 12, 12, 12], finishedWith });
    expect(middling).toMatchObject({ shouldCarryOn: true, goal: { id: 'caves' } });
    expect(middling?.reasons[0]?.cats.map(({ className }) => className)).toEqual(['Fighter', 'Hunter', 'Mage']);
    expect(advise({ health: [12, 12, 12, 12] })?.isClear).toBe(false);
    expect(advise({ health: [6, 6, 6, 6], finishedWith })?.shouldCarryOn).toBe(false);
  });

  it('knows whether the boss is beaten', () => {
    expect(advise({ isCleared: false })?.isTime).toBe(false);
  });

  it('gives away nothing that the player has yet to open up', () => {
    expect(advise({ area: 'caves' })).toBeNull();
    expect(advise({ unlocked: ['alley', 'sewers'] })).toBeNull();
    expect(advise({ area: 'alley', unlocked: ['alley', 'sewers'] })).toMatchObject({ next: { id: 'sewers' }, goal: null });
  });

  it('mentions gear before the last chapter, and has nothing to say in it', () => {
    const unlocked = [...ACT_ONE, 'meatworld'];
    expect(marksOf(advise({ area: 'caves', unlocked, backpack: ['Lard'] }))).toContain('- gear');
    expect(marksOf(advise({ area: 'sewers', unlocked, backpack: ['Lard'] }))).not.toContain('- gear');
    expect(advise({ area: 'meatworld', unlocked })).toBeNull();
  });

  it('names no area when there are several ways on', () => {
    const advice = advise({ area: 'desert', unlocked: ['desert', 'bunker', 'crater'], finishedWith: {} });
    expect(advice).toMatchObject({ shouldCarryOn: true, next: null, goal: null });
  });
});
