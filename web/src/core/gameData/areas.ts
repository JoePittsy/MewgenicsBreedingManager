import type { AreaInfo } from '../model/gameData';
import { displayName } from '../cats/displayName';
import areas from './areas.json';

export const AREAS: readonly AreaInfo[] = areas;
/** The first of the areas that the player gets a mark for finishing with a class. */
const FIRST_GOAL = 3;

/** Reaching this chapter is the end of an act. */
export const LAST_CHAPTER = 4;

export const findArea = (id: string): AreaInfo | undefined => AREAS.find((area) => area.id === id);

export const isGoal = ({ chapter = 0 }: AreaInfo) => chapter >= FIRST_GOAL;

/** The name of an area for the middle of a sentence, such as "the Alley". */
export function areaName(id: string): string {
  const name = findArea(id)?.name ?? displayName(id);
  return name.replace(/^The /, 'the ');
}
