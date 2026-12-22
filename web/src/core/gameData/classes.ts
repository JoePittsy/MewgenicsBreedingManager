import type { ClassInfo } from '../model/gameData';
import classes from './classes.json';

export const CLASSES: readonly ClassInfo[] = classes;

const NAMES = new Map(CLASSES.map(({ id, name }) => [id, name]));

/** The game shows some classes under another name than the one it saves, such as Cleric for `Medic`. */
export function className(id: string): string {
  return NAMES.get(id) ?? id;
}
