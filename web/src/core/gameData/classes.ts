import type { ClassInfo } from '../model/gameData';
import type { StatValues } from '../model/stats';
import classes from './classes.json';

export const CLASSES: readonly ClassInfo[] = classes;

const BY_ID = new Map(CLASSES.map((info) => [info.id, info]));

/** The game shows some classes under another name than the one it saves, such as Cleric for `Medic`. */
export function className(id: string): string {
  return BY_ID.get(id)?.name ?? id;
}

/** What the class adds to each stat, or null for a cat without one. */
export function classBonuses(id: string): StatValues | null {
  return BY_ID.get(id)?.bonuses ?? null;
}
