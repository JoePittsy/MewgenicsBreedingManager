import type { ItemSet } from '../model/gameData';
import itemSets from './itemSets.json';

const SETS: Record<string, ItemSet> = itemSets;

export const findItemSet = (id: string): ItemSet | undefined => SETS[id];
