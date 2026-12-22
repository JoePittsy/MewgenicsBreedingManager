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

export function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export function describeInbreeding(inbreeding: number): string {
  const level = inbreedingLevel(inbreeding);
  return `${level === 'not' ? 'no' : level}, ${percent(inbreeding)}`;
}
