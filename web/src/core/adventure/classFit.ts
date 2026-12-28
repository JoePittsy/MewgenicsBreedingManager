import type { Cat } from '../model/cat';
import { CLASSES } from '../gameData/classes';
import type { ClassInfo } from '../model/gameData';
import type { StatValues } from '../model/stats';

const BASE_CLASSES = ['Fighter', 'Hunter', 'Mage', 'Medic', 'Tank', 'Thief'];
/** These grow every stat, so no cat suits them better than another. */
const NEVER_SUGGESTED = new Set(['Jester', 'Colorless']);

export interface ClassFit {
  info: ClassInfo;
  /** The cat's stats that this class relies on, with class bonuses, added up. */
  score: number;
}

/**
 * Classes the player can use: the base ones, plus any that a cat in the save already has.
 * The save does not say which classes are unlocked, but a cat having one proves it.
 */
export function findAvailableClasses(cats: readonly Cat[]): ClassInfo[] {
  const byId = new Map(CLASSES.map((info) => [info.id, info]));
  const used = new Set(cats.map((cat) => cat.className));
  const advanced = [...used].filter((id) => !BASE_CLASSES.includes(id) && !NEVER_SUGGESTED.has(id)).sort();
  return [...BASE_CLASSES, ...advanced].map((id) => byId.get(id)).filter((info) => info !== undefined);
}

export function fitOf(stats: StatValues, info: ClassInfo): ClassFit {
  let score = 0;
  for (const stat of info.growth) score += (stats[stat] as number) + (info.bonuses[stat] as number);
  return { info, score };
}

/** The class that suits a cat best. The first one listed wins a tie. */
export function bestClass(stats: StatValues, classes: readonly ClassInfo[]): ClassFit | null {
  let best: ClassFit | null = null;
  for (const info of classes) {
    const fit = fitOf(stats, info);
    if (!best || fit.score > best.score) best = fit;
  }
  return best;
}
