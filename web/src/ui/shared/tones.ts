/** Text colours, defined in `tones.css` and set with a `data-tone` attribute. */
export type Tone = 'seven' | 'good' | 'warn' | 'bad' | 'quiet' | 'muted';

/** The most a cat can be born with. */
const BEST_STAT = 7;
const POOR_STAT = 3;

/** Middling stats have no tone, so that the ones that matter stand out. */
export function statTone(value: number): Tone | undefined {
  if (value >= BEST_STAT) return 'seven';
  return value <= POOR_STAT ? 'bad' : undefined;
}

/** Calm cats are easier to breed, and so are cats with little inbreeding. */
const LEVEL_TONES: Record<string, Tone> = {
  low: 'good',
  high: 'bad',
  not: 'good',
  moderately: 'warn',
  highly: 'bad',
  extremely: 'bad',
};

export function levelTone(level: string): Tone | undefined {
  return LEVEL_TONES[level];
}
