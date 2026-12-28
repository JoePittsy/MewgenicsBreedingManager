/** How the player likes the scores to be laid out. */
export interface ScoreView {
  mode: 'detailed' | 'simple';
  /** What the cells hold: points, what they were given for, or both. */
  cells: 'points' | 'values' | 'both';
  /** What the bars below the points compare them with: their column, or the cat's other points. */
  bars: 'none' | 'column' | 'row';
  showsStats: boolean;
  showsSetup: boolean;
}

export const DEFAULT_SCORE_VIEW: ScoreView = { mode: 'detailed', cells: 'points', bars: 'column', showsStats: true, showsSetup: false };
