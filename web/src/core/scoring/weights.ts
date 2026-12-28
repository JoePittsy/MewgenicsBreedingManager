/** Points that Detailed scoring gives, and the limits that decide when it gives them. */
export interface Weights {
  /** The highest stat total in scope gets all of this, and the lowest gets none. */
  statTotal: number;
  /** For each 7 that few cats have. The only cat with one gets double. */
  rareSeven: number;
  /** A 7 loses value once more cats than this have it. */
  rareUpTo: number;
  /** For each stat of at least `highFrom`. */
  highStat: number;
  highFrom: number;
  /** When other cats have all the same 7s and more. Given in full from `outclassedBy` such cats. */
  outclassed: number;
  outclassedBy: number;
  /** For charisma of 4, and double below that. */
  lowCharisma: number;
  /** Once a cat is older than `oldFrom`, and again every three days. */
  oldAge: number;
  oldFrom: number;
  gay: number;
  bi: number;
  unknownSex: number;
  highLibido: number;
  lowLibido: number;
  highAggression: number;
  lowAggression: number;
  /** For an average risk of at most `safeUpTo` percent. */
  safeGenes: number;
  safeUpTo: number;
  /** For a risk above that, `riskScale` percent of this for each percent over. */
  riskyGenes: number;
  riskScale: number;
  loverInScope: number;
  loverInRoom: number;
  /** For each cat that it hates or that hates it. */
  rivalInScope: number;
  rivalInRoom: number;
  /** Shared between the cats that have the trait. The only one gets double. */
  topTrait: number;
  goodTrait: number;
  /** In full for every cat that has the trait. */
  badTrait: number;
}

export const DEFAULT_WEIGHTS: Weights = {
  statTotal: 4,
  rareSeven: 5,
  rareUpTo: 7,
  highStat: 2,
  highFrom: 7,
  outclassed: 0,
  outclassedBy: 1,
  lowCharisma: 0,
  oldAge: -2,
  oldFrom: 10,
  gay: 0,
  bi: 0,
  unknownSex: 1,
  highLibido: 0.5,
  lowLibido: -0.5,
  highAggression: -1,
  lowAggression: 1,
  safeGenes: 2,
  safeUpTo: 2,
  riskyGenes: -2,
  riskScale: 10,
  loverInScope: 1,
  loverInRoom: 0,
  rivalInScope: -2,
  rivalInRoom: 0,
  topTrait: 2,
  goodTrait: 2,
  badTrait: -2,
};
