import type { Grader } from '../../core/cats/grading';
import type { CatScore } from '../../core/scoring/catScore';
import type { ScoreView } from '../../storage/scoreView';
import { signed } from '../shared/format';
import type { Tone } from '../shared/tones';

/** To one decimal, as more would only be noise. */
export function formatPoints(points: number): string {
  return signed(Math.round(points * 10) / 10);
}

/** What the score table's columns need to know besides the score itself. */
export interface ScoreContext {
  view: ScoreView;
  /** The most points given or taken in each column. */
  peaks: Readonly<Record<string, number>>;
  /** Every total on show, lowest first. */
  totals: readonly number[];
  /** Simple scores below this stand out. */
  lowScore: number;
  grader: Grader;
}

export function findPeaks(scores: readonly CatScore[]): Record<string, number> {
  const peaks: Record<string, number> = {};
  for (const { points } of scores) {
    for (const [id, value] of Object.entries(points)) peaks[id] = Math.max(peaks[id] ?? 0, Math.abs(value));
  }
  return peaks;
}

/** From -1 to 1, compared with the rest of the column or with the cat's other points. */
export function heatOf({ points }: CatScore, id: string, { view, peaks }: ScoreContext): number {
  if (view.heat === 'none') return 0;
  const peak = view.heat === 'column' ? peaks[id] : Math.max(...Object.values(points).map(Math.abs));
  return (points[id] ?? 0) / (peak || 1);
}

/** Simple scores have a limit. Detailed ones only mean something next to each other, so those go by quarters. */
export function totalTone(total: number, { view, totals, lowScore }: ScoreContext): Tone | undefined {
  if (view.mode === 'simple') return total < lowScore ? 'bad' : undefined;
  const share = totals.filter((other) => other < total).length / Math.max(totals.length - 1, 1);
  if (share >= 0.75) return 'good';
  if (share >= 0.5) return undefined;
  return share >= 0.25 ? 'quiet' : 'bad';
}
