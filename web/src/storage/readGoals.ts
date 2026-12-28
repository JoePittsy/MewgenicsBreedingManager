import { DEFAULT_GOALS, type Goal, GOAL_IDS, type Goals, STRONGEST_WISH } from '../core/planning/goals';
import { type Stat, STATS } from '../core/model/stats';
import { asList, asObject, isNumber, readEntries } from './json';

function isWish(value: unknown): value is number {
  return isNumber(value) && value !== 0 && Math.abs(value) <= STRONGEST_WISH;
}

function readGoal(value: unknown, usual: Goal): Goal {
  const { wishes, stats } = asObject(value);
  const isStat = (stat: unknown): stat is Stat => STATS.includes(stat as Stat);
  return { wishes: readEntries(wishes, isWish), stats: Array.isArray(stats) ? asList(stats).filter(isStat) : usual.stats };
}

/** Reads the breeding goals, with the usual ones for any that are missing. */
export function readGoals(value: unknown): Goals {
  const goals = asObject(value);
  return Object.fromEntries(GOAL_IDS.map((id) => [id, readGoal(goals[id], DEFAULT_GOALS[id])])) as unknown as Goals;
}
