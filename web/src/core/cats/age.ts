import type { CatRecord } from '../model/cat';

const OLDEST_AGE = 100;

/** Cats with this disorder never grow old. */
export function isAgeless({ disorders }: CatRecord): boolean {
  return disorders.some((disorder) => disorder.toLowerCase() === 'eternalyouth');
}

/** Age in days. Cats that left long ago have none, as nobody knows how they are getting on. */
export function ageOf(cat: CatRecord, today: number): number | null {
  if (cat.birthDay === null) return null;
  const age = today - cat.birthDay;
  return age <= OLDEST_AGE || isAgeless(cat) ? age : null;
}
