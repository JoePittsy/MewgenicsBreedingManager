import type { CatRecord } from '../model/cat';

const OLDEST_AGE = 100;

/** Cats with this disorder never grow old. */
export function isAgeless({ disorders }: CatRecord): boolean {
  return disorders.some((disorder) => disorder.toLowerCase() === 'eternalyouth');
}

/** Age in days. Padding in the save can look like day 0, so the latest day not in the future is used. */
export function ageOf(cat: CatRecord, today: number): number | null {
  const birthDay = cat.birthDays.find((day) => day <= today);
  if (birthDay === undefined) return null;
  const age = today - birthDay;
  return age <= OLDEST_AGE || isAgeless(cat) ? age : null;
}
