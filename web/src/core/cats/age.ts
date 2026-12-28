import type { CatRecord } from '../model/cat';

const OLDEST_AGE = 100;
/** Kittens grow up on their second day. */
const GROWN_AGE = 2;

/** Cats with this disorder stay kittens forever. */
export function isAgeless({ disorders }: CatRecord): boolean {
  return disorders.some((disorder) => disorder.toLowerCase() === 'eternalyouth');
}

/** Age in days. Cats that left long ago have none, as nobody knows how they are getting on. */
export function ageOf(cat: CatRecord, today: number): number | null {
  if (cat.birthDay === null) return null;
  const age = today - cat.birthDay;
  return age <= OLDEST_AGE || isAgeless(cat) ? age : null;
}

export function isKittenOn(cat: CatRecord, today: number): boolean {
  return isAgeless(cat) || (cat.birthDay !== null && today - cat.birthDay < GROWN_AGE);
}
