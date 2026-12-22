import { whyNoKittens } from '../genetics/attraction';
import type { Cat } from '../model/cat';

function areCloseFamily(a: Cat, b: Cat): boolean {
  if (a.parents.includes(b.key) || b.parents.includes(a.key)) return true;
  return a.parents.some((parent) => parent !== null && b.parents.includes(parent));
}

function areEnemies(a: Cat, b: Cat): boolean {
  return a.haterKey === b.key || b.haterKey === a.key;
}

/** Why two cats should not be paired up, or null when they are a good match. */
export function whyNotPair(a: Cat, b: Cat): string | null {
  const obstacle = whyNoKittens(a, b);
  if (obstacle !== null) return obstacle;
  if (areCloseFamily(a, b)) return 'They are parent and child, or share a parent';
  return areEnemies(a, b) ? 'They hate each other, so they are likely to fight' : null;
}

export function isGoodMatch(a: Cat, b: Cat): boolean {
  return whyNotPair(a, b) === null;
}
