import { type GoalId, STRONGEST_WISH } from '../../core/planning/goals';

export const GOAL_NAMES: Record<GoalId, string> = {
  allRound: 'All-round',
  melee: 'Melee',
  ranged: 'Ranged',
  magic: 'Magic',
};

const HALF = STRONGEST_WISH / 2;

/** How much a trait can be wanted, strongest first. */
const LEVELS: readonly (readonly [strength: number, name: string])[] = [
  [STRONGEST_WISH, 'Want a lot'],
  [HALF, 'Want'],
  [0, "Don't mind"],
  [-HALF, 'Avoid'],
  [-STRONGEST_WISH, 'Avoid a lot'],
];

/** The levels as options for a `Select`. Unlike plain numbers, names keep their order. */
export const WISH_NAMES = Object.fromEntries(LEVELS.map(([, name]) => [name, name]));

export function strengthOf(name: string): number {
  return LEVELS.find((level) => level[1] === name)?.[0] ?? 0;
}

export function nameOfStrength(strength: number): string {
  return LEVELS.find(([value]) => strength >= value)?.[1] ?? 'Avoid a lot';
}
