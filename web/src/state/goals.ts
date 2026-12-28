import { type Goal, type GoalId, type Goals, type Wishes } from '../core/planning/goals';
import { changeSetting, useSettingsStore } from './settingsStore';

export function useGoals(): Goals {
  return useSettingsStore((state) => state.goals);
}

export function changeGoal(id: GoalId, change: Partial<Goal>): void {
  const { goals } = useSettingsStore.getState();
  changeSetting('goals', { ...goals, [id]: { ...goals[id], ...change } });
}

/** Sets how much a trait is wanted. 0 means that it makes no difference. */
export function setWish(id: GoalId, key: string, strength: number): void {
  const { [key]: _previous, ...others } = useSettingsStore.getState().goals[id].wishes;
  const wishes: Wishes = strength === 0 ? others : { ...others, [key]: strength };
  changeGoal(id, { wishes });
}
