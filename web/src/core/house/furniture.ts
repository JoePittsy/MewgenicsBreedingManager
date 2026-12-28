import furniture from '../gameData/furniture.json';
import { displayName } from '../cats/displayName';
import type { FurnitureInfo } from '../model/gameData';
import type { FurnitureItem } from '../model/save';

const FURNITURE: Record<string, FurnitureInfo> = furniture;

/** Looks up a piece of furniture by the name used in saves. */
export function furnitureInfo(id: string): FurnitureInfo {
  return FURNITURE[id] ?? { name: displayName(id), stats: {} };
}

/** Identical pieces of furniture in one room. */
export interface FurnitureGroup {
  id: string;
  info: FurnitureInfo;
  /** Room id, or an empty string for storage. */
  room: string;
  count: number;
}

export function groupFurniture(items: readonly FurnitureItem[]): FurnitureGroup[] {
  const groups = new Map<string, FurnitureGroup>();
  for (const { name, room } of items) {
    const id = `${name} ${room}`;
    const group = groups.get(id);
    if (group) group.count += 1;
    else groups.set(id, { id, info: furnitureInfo(name), room, count: 1 });
  }
  return [...groups.values()];
}
