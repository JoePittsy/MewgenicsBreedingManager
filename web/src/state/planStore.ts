import { create } from 'zustand';

export interface PlanState<Plan> {
  /** The latest plan, which stays while a new one is being worked out. */
  plan: Plan | null;
  isWorking: boolean;
  problem: string | null;
}

/** Keeps a plan that takes a while to work out. Only ever works on the newest wishes, however fast they change. */
export function createPlanStore<Wishes, Plan>(workOut: (wishes: Wishes) => Promise<Plan>) {
  const NO_PLAN: PlanState<Plan> = { plan: null, isWorking: false, problem: null };
  const useStore = create<PlanState<Plan>>(() => NO_PLAN);
  let next: { campaignId: string; wishes: Wishes } | undefined;
  let campaign: string | undefined;
  /** What the current plan is for, or will be. */
  let asked: Wishes | undefined;

  async function workThrough(): Promise<void> {
    useStore.setState({ isWorking: true });
    while (next) {
      const { campaignId, wishes } = next;
      next = undefined;
      try {
        const plan = await workOut(wishes);
        // The player may have opened another save in the meantime.
        if (campaignId === campaign) useStore.setState({ plan, problem: null });
      } catch (error) {
        asked = undefined; // So that asking again tries again.
        useStore.setState({ plan: null, problem: error instanceof Error ? error.message : String(error) });
      }
    }
    useStore.setState({ isWorking: false });
  }

  /** Asks for a plan for the open save. Asking for the same one again, as every page that shows it does, costs nothing. */
  function ask(campaignId: string, wishes: Wishes): void {
    if (wishes === asked) return;
    asked = wishes;
    if (campaignId !== campaign) useStore.setState({ plan: null, problem: null });
    campaign = campaignId;
    next = { campaignId, wishes };
    if (!useStore.getState().isWorking) void workThrough();
  }

  return { useStore, ask };
}
