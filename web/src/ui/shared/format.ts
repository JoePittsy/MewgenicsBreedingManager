import { inbreedingLevel } from '../../core/cats/traitLevels';
import type { Tone } from './tones';

/** A chance from 0 to 1 as a whole percentage. */
export function percent(chance: number): string {
  if (chance > 0 && chance < 0.005) return '<1%';
  if (chance < 1 && chance > 0.995) return '>99%';
  return `${Math.round(chance * 100)}%`;
}

export function riskTone(risk: number): Tone | undefined {
  if (risk >= 0.5) return 'bad';
  return risk >= 0.2 ? 'warn' : undefined;
}

/** From here on, decimals only get in the way. */
const BIG_NUMBER = 10;

/** An average: "0", "0.5" or "80". */
export function averaged(value: number): string {
  if (value >= BIG_NUMBER) return String(Math.round(value));
  const text = value.toFixed(1);
  return text === '0.0' ? '0' : text;
}

export function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export function describeInbreeding(inbreeding: number): string {
  const level = inbreedingLevel(inbreeding);
  return `${level === 'not' ? 'no' : level}, ${percent(inbreeding)}`;
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** Small numbers as words, for sentences. */
export function inWords(count: number): string {
  return WORDS[count] ?? String(count);
}

/** An amount with the right word after it: "1 box" or "3 boxes". */
export const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const LIST = new Intl.ListFormat('en-GB');

/** Joins names as in a sentence: "Kari, Ford and Walton". */
export function listNames(names: readonly string[]): string {
  return LIST.format(names);
}
