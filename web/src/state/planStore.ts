import { useEffect } from 'react';
import { create } from 'zustand';
import type { Save } from '../core/model/save';

export interface PlanState<Plan> {
  /** The latest plan, which stays while a new one is being worked out. */
  plan: Plan | null;
  problem: string | null;
  /** True until the plan is what the current wishes lead to. */
  isWorking: boolean;
}

interface Answer<Wishes, Plan> extends Omit<PlanState<Plan>, 'isWorking'> {
  /** The wishes that the plan, or the problem, is for. */
  wishes: Wishes | null;
}

/** Keeps a plan that takes a while to work out. Only ever works on the newest wishes, however fast they change. */
export function createPlanStore<Wishes, Plan>(workOut: (wishes: Wishes) => Promise<Plan>) {
  const NO_ANSWER: Answer<Wishes, Plan> = { plan: null, problem: null, wishes: null };
  const useStore = create<Answer<Wishes, Plan>>(() => NO_ANSWER);
  let next: { campaignId: string; wishes: Wishes } | undefined;
  let campaign: string | undefined;
  /** What the current plan is for, or will be. */
  let asked: Wishes | undefined;
  let isBusy = false;

  async function workThrough(): Promise<void> {
    isBusy = true;
    while (next) {
      const { campaignId, wishes } = next;
      next = undefined;
      try {
        const plan = await workOut(wishes);
        // The player may have opened another save in the meantime.
        if (campaignId === campaign) useStore.setState({ plan, problem: null, wishes });
      } catch (error) {
        asked = undefined; // So that asking again tries again.
        useStore.setState({ plan: null, problem: error instanceof Error ? error.message : String(error), wishes });
      }
    }
    isBusy = false;
  }

  /** Asks for a plan for the open save. Asking for the same one again, as every page that shows it does, costs nothing. */
  function ask(campaignId: string, wishes: Wishes): void {
    if (wishes === asked) return;
    asked = wishes;
    if (campaignId !== campaign) useStore.setState(NO_ANSWER);
    campaign = campaignId;
    next = { campaignId, wishes };
    if (!isBusy) void workThrough();
  }

  /** The plan for a save. Leave out the wishes for as long as something that they depend on is being worked out. */
  function usePlan(save: Save | undefined, wishes: Wishes | null): PlanState<Plan> {
    const { plan, problem, wishes: answered } = useStore();
    useEffect(() => {
      if (save && wishes) ask(save.campaignId, wishes);
    }, [save, wishes]);
    return { plan, problem, isWorking: wishes === null || wishes !== answered };
  }

  return { useStore, ask, usePlan };
}
