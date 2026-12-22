/** Text colours, defined in `theme.css` and set with a `data-tone` attribute. */
export type Tone =
  | 'stat1'
  | 'stat2'
  | 'stat3'
  | 'stat5'
  | 'stat6'
  | 'best'
  | 'exceptional'
  | 'good'
  | 'warn'
  | 'bad'
  | 'info'
  | 'quiet'
  | 'muted';

/** Middling stats have no tone, so they look like ordinary text. */
const STAT_TONES: readonly (Tone | undefined)[] = ['stat1', 'stat1', 'stat2', 'stat3', undefined, 'stat5', 'stat6'];

export function statTone(value: number): Tone | undefined {
  return value >= STAT_TONES.length ? 'best' : STAT_TONES[Math.max(value, 0)];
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
