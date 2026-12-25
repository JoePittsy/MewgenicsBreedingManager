import { isAgeless } from '../cats/age';
import type { Cat } from '../model/cat';
import { STATS } from '../model/stats';

const CHARISMA = STATS.indexOf('CHA');
/** The game turns a pair down below this. */
const LOWEST_ACCEPTED = 0.05;
/** No kittens are born in a room at this comfort or below. */
const NO_COMFORT = -10;

export function canBreedAt(comfort: number): boolean {
  return comfort > NO_COMFORT;
}

function loverFactor(chooser: Cat, chosen: Cat): number {
  if (chosen.loverKey === null) return 1;
  return chosen.loverKey === chooser.key ? 1 + chosen.loverAffinity : 1 - chosen.loverAffinity;
}

function orientationFactor(chooser: Cat, chosen: Cat): number {
  if (chooser.gender === 'unknown' || chosen.gender === 'unknown') return 1;
  const angle = (Math.PI / 2) * chosen.sameSexAttraction;
  return chooser.gender === chosen.gender ? Math.sin(angle) : Math.cos(angle);
}

/** What the game calls attraction or compatibility, when one cat chooses another. 0 is none, and it can pass 1. */
export function attraction(chooser: Cat, chosen: Cat): number {
  if (isAgeless(chooser)) return 0; // Stays a kitten forever.
  const charisma = Math.max(chooser.totalStats[CHARISMA] ?? 0, 0);
  return 0.15 * charisma * (chosen.libido ?? 0.5) * loverFactor(chooser, chosen) * orientationFactor(chooser, chosen);
}

/** Puts the father first. A neutral cat takes whichever role is left. */
export function fatherFirst(a: Cat, b: Cat): [Cat, Cat] {
  return a.gender === 'female' || b.gender === 'male' ? [b, a] : [a, b];
}

/** Whichever cat makes the first move, the game then decides as if the father had. */
function isAccepted(a: Cat, b: Cat): boolean {
  const [father, mother] = fatherFirst(a, b);
  const eitherWay = a.gender === 'unknown' && b.gender === 'unknown' ? attraction(mother, father) : 0;
  return Math.max(attraction(father, mother), eitherWay) >= LOWEST_ACCEPTED;
}

/** Why two cats can never have kittens together, or null when they can. */
export function whyNoKittens(a: Cat, b: Cat): string | null {
  if (a.key === b.key) return 'This is one cat';
  const ageless = [a, b].find(isAgeless);
  if (ageless) return `No kittens: ${ageless.name} never grows up`;
  if (a.gender === b.gender && a.gender !== 'unknown') return 'No kittens: same sex';
  return isAccepted(a, b) ? null : 'No kittens: not attracted';
}

/** How attracted the two are on average, since either may choose the other. */
export function mutualAttraction(a: Cat, b: Cat): number {
  return (attraction(a, b) + attraction(b, a)) / 2;
}

/**
 * Chance of kittens in one night, when the two have a room to themselves. Each makes a move in turn. A move takes
 * two rolls, and failing only the second ends the night for both.
 */
export function nightlyChance(a: Cat, b: Cat, comfort: number): number {
  if (!canBreedAt(comfort) || whyNoKittens(a, b) !== null) return 0;
  const roll = (chooser: Cat, chosen: Cat) => Math.min(attraction(chooser, chosen) * Math.sqrt(1 + 0.1 * comfort), 1);
  const [rollA, rollB] = [roll(a, b), roll(b, a)];
  const inTurn = (first: number, second: number) => first ** 2 + (1 - first) * second ** 2;
  return (inTurn(rollA, rollB) + inTurn(rollB, rollA)) / 2;
}

export function twinChance(a: Cat, b: Cat): number {
  return a.fertility * b.fertility - 1;
}
