import type { ItemInfo } from '../model/gameData';
import { displayName } from '../cats/displayName';
import items from './items.json';

const ITEMS: Record<string, ItemInfo> = items;

export function describeItem(id: string): ItemInfo {
  return ITEMS[id] ?? { name: displayName(id), effect: '' };
}
