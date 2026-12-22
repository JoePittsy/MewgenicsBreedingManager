import type { Cat } from '../model/cat';

/** The game's rules on who can have kittens. A cat of unknown gender can breed with anyone. */
export function canHaveKittens(a: Cat, b: Cat): boolean {
  if (a.key === b.key) return false;
  if (a.gender === 'unknown' || b.gender === 'unknown') return true;
  return a.gender !== b.gender && !(a.sexuality === 'gay' && b.sexuality === 'gay');
}

/** Whether a pair is worth considering: able to breed, not enemies, and not parent and child. */
export function isPossiblePair(a: Cat, b: Cat): boolean {
  const areEnemies = a.haterKey === b.key || b.haterKey === a.key;
  const areParentAndChild = a.parents.includes(b.key) || b.parents.includes(a.key);
  return canHaveKittens(a, b) && !areEnemies && !areParentAndChild;
}
