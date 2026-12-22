import { describe, expect, it, vi } from 'vitest';
import { createPlanStore } from '../../src/state/planStore';

const settled = () => new Promise((resolve) => setTimeout(resolve));

function makeStore() {
  const workOut = vi.fn((wishes: { goal: string }) =>
    wishes.goal === 'impossible' ? Promise.reject(new Error('No way')) : Promise.resolve(`plan for ${wishes.goal}`),
  );
  return { workOut, ...createPlanStore(workOut) };
}

describe('createPlanStore', () => {
  it('does not work out the same plan twice', async () => {
    const { workOut, ask, useStore } = makeStore();
    const wishes = { goal: 'sevens' };
    ask('a', wishes);
    ask('a', wishes);
    await settled();
    ask('a', wishes);
    expect(workOut).toHaveBeenCalledTimes(1);
    expect(useStore.getState()).toEqual({ plan: 'plan for sevens', isWorking: false, problem: null });
  });

  it('skips wishes that were replaced before it got to them', async () => {
    const { workOut, ask, useStore } = makeStore();
    for (const goal of ['first', 'second', 'third']) ask('a', { goal });
    await settled();
    expect(workOut.mock.calls.map(([{ goal }]) => goal)).toEqual(['first', 'third']);
    expect(useStore.getState().plan).toBe('plan for third');
  });

  it('tries again after a problem', async () => {
    const { workOut, ask, useStore } = makeStore();
    const wishes = { goal: 'impossible' };
    ask('a', wishes);
    await settled();
    expect(useStore.getState().problem).toBe('No way');
    ask('a', wishes);
    expect(workOut).toHaveBeenCalledTimes(2);
  });

  it('drops the plan of another save', async () => {
    const { ask, useStore } = makeStore();
    ask('a', { goal: 'one' });
    await settled();
    ask('b', { goal: 'two' });
    expect(useStore.getState().plan).toBeNull();
  });
});
