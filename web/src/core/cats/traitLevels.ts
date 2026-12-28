/** Aggression and libido, which the save stores from 0 to 1. */
export function personalityLevel(value: number | null): string {
  if (value === null) return '';
  if (value < 0.3) return 'low';
  return value > 0.7 ? 'high' : 'average';
}

const INBREEDING_LEVELS = [
  [0.1, 'not'],
  [0.25, 'slightly'],
  [0.5, 'moderately'],
  [0.8, 'highly'],
] as const;

export function inbreedingLevel(value: number): string {
  return INBREEDING_LEVELS.find(([upTo]) => value <= upTo)?.[1] ?? 'extremely';
}
