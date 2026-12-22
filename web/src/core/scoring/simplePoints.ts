export const LEVELS = ['low', 'average', 'high'] as const;
export const SEXUALITIES = ['straight', 'bi', 'gay'] as const;
export const INBREEDING_LEVELS = ['not', 'slightly', 'moderately', 'highly', 'extremely'] as const;

type PointsFor<Options extends readonly string[]> = Readonly<Record<Options[number], number>>;

/** Points that Simple scoring gives. */
export interface SimplePoints {
  /** For each point in a stat. */
  perStat: number;
  perPassive: number;
  /** For each active ability after the first. */
  perExtraAbility: number;
  inbreeding: PointsFor<typeof INBREEDING_LEVELS>;
  libido: PointsFor<typeof LEVELS>;
  aggression: PointsFor<typeof LEVELS>;
  sexuality: PointsFor<typeof SEXUALITIES>;
}

export const DEFAULT_POINTS: SimplePoints = {
  perStat: 1,
  perPassive: 1,
  perExtraAbility: 0,
  inbreeding: { not: 2, slightly: 0, moderately: -1, highly: -10, extremely: -10 },
  libido: { low: -10, average: 0, high: 1 },
  aggression: { low: -1, average: 0, high: 1 },
  sexuality: { straight: 0, bi: -10, gay: -10 },
};
