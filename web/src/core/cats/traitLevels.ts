/** Aggression and libido, which the save stores from 0 to 1. */
export function personalityLevel(value: number | null): string {
  if (value === null) return '';
  if (value < 0.3) return 'Low';
  return value > 0.7 ? 'High' : 'Average';
}

const INBREEDING_LEVELS = [
  [0.1, 'Not inbred'],
  [0.25, 'Slightly inbred'],
  [0.5, 'Moderately inbred'],
  [0.8, 'Highly inbred'],
] as const;

export function inbreedingLevel(value: number): string {
  return INBREEDING_LEVELS.find(([upTo]) => value <= upTo)?.[1] ?? 'Extremely inbred';
}
