import { create } from 'zustand';
import type { GoalId } from '../core/planning/goals';

/** What the Mutation planner is showing. */
interface PlannerState {
  goalId: GoalId;
  /** Highest risk to show, from 0 to 1. */
  maxRisk: number;
}

export const usePlannerStore = create<PlannerState>(() => ({ goalId: 'allRound', maxRisk: 0.2 }));
