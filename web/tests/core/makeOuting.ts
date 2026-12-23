import { examineParty } from '../../src/core/adventure/condition';
import type { Verdict } from '../../src/core/adventure/weighing';
import type { Adventure, PartyMember } from '../../src/core/model/adventure';
import { makeCat } from './makeCat';

const CLASSES = ['Fighter', 'Hunter', 'Mage', 'Medic'];
export const ACT_ONE = ['alley', 'sewers', 'junkyard', 'caves', 'boneyard'];

export interface OutingChanges extends Partial<Adventure> {
  /** Health of each cat, or null for all of it. */
  health?: (number | null)[];
  isCleared?: boolean;
}

/** A party in the Sewers that has finished everything before and carries nothing, unless told otherwise. */
export function makeOuting({ health = [null, null, null, null], isCleared = true, ...changes }: OutingChanges = {}) {
  const area = changes.area ?? 'sewers';
  const members = health.map((left, key): PartyMember => {
    const areasCleared = isCleared ? [area] : [];
    return { key, level: 1, health: left, injuries: [], items: [], carriedEffects: [], areasCleared };
  });
  const adventure: Adventure = {
    ...{ teamName: '', area, party: members, lost: [], coins: 0, food: 0, furnitureBoxes: 0, backpack: [] },
    ...{ unlocked: ACT_ONE, hasHardPaths: true },
    finishedWith: { caves: CLASSES, boneyard: CLASSES, meatworld: CLASSES },
    ...changes,
  };
  const cats = health.map((_, key) => makeCat({ key, className: CLASSES[key] }));
  const party = examineParty(members, new Map(cats.map((cat) => [cat.key, cat])), 0);
  return { party, adventure };
}

/** The reasons as they show, such as "++ health". */
export const marksOf = (advice: Verdict<string> | null) =>
  advice?.reasons.map(({ kind, isFor, size }) => `${(isFor ? '+' : '-').repeat(size)} ${kind}`);
