/** How the player likes the scores to be laid out. */
export interface ScoreView {
  mode: 'detailed' | 'simple';
  /** What the cells hold: points, what they were given for, or both. */
  cells: 'points' | 'values' | 'both';
  /** Colour the points by how they compare within their column, or with the cat's other points. */
  heat: 'none' | 'column' | 'row';
  showsStats: boolean;
  showsSetup: boolean;
}

export const DEFAULT_SCORE_VIEW: ScoreView = { mode: 'detailed', cells: 'points', heat: 'column', showsStats: true, showsSetup: false };
