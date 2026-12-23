import { describe, expect, it } from 'vitest';
import { adviseHardPath } from '../../src/core/adventure/hardPath';
import { adviseHomeward } from '../../src/core/adventure/homeward';
import { makeOuting, marksOf, type OutingChanges } from './makeOuting';

function advise(changes: OutingChanges = {}) {
  const { party, adventure } = makeOuting({ isCleared: false, ...changes });
  return adviseHardPath(party, adventure, () => false);
}

describe('adviseHardPath', () => {
  it('sends a party in good shape down it, for the extra level and better items', () => {
    const advice = advise();
    expect(advice).toMatchObject({ isYes: true, isClear: true });
    expect(marksOf(advice)).toEqual(['+++ health', '++ reward']);
  });

  it('steers a battered party away from it', () => {
    const advice = advise({ health: [3, 4, 12, 14] });
    expect(advice).toMatchObject({ isYes: false, isClear: true });
    expect(marksOf(advice)?.at(-1)).toBe('-- reward');
  });

  it('asks for more than carrying on does', () => {
    const worn = { health: [11, 11, 11], coins: 60, isCleared: false };
    const { party, adventure } = makeOuting({ ...worn, finishedWith: {} });
    expect(adviseHomeward(party, adventure, () => false)?.isYes).toBe(true);
    expect(advise({ ...worn, finishedWith: {} })?.isYes).toBe(false);
  });

  it('is not for two cats, however healthy', () => {
    expect(advise({ health: [null, null] })?.isYes).toBe(false);
    expect(advise({ health: [null, null, null] })?.isYes).toBe(true);
  });

  it('only shows where there can be one ahead', () => {
    expect(advise({ hasHardPaths: false })).toBeNull();
    expect(advise({ isCleared: true })).toBeNull();
    expect(advise({ area: 'meatworld' })).toBeNull();
    expect(advise({ area: 'tutorial' })).toBeNull();
  });
});
