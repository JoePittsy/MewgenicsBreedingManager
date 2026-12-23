import type { AreaInfo } from '../model/gameData';
import { displayName } from '../cats/displayName';
import areas from './areas.json';

const AREAS: readonly AreaInfo[] = areas;

/** The name of an area for the middle of a sentence, such as "the Alley". */
export function areaName(id: string): string {
  const name = AREAS.find((area) => area.id === id)?.name ?? displayName(id);
  return name.replace(/^The /, 'the ');
}
