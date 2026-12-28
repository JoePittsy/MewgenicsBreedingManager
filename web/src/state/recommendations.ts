import { findAvailableClasses } from '../core/adventure/classFit';
import type { Grader } from '../core/cats/grading';
import { memoizeLast } from '../core/memoizeLast';
import type { Cat } from '../core/model/cat';
import { catsIn, type SevensPlan } from '../core/planning/sevens/planSevens';
import type { BreedingMarks } from '../core/recommendations/keepers';
import { recommendActions, type Recommendations } from '../core/recommendations/recommend';
import { useBreedingMarks } from './breedingMarks';
import { useGrader } from './grader';
import { useSevensPlan } from './sevensPlan';
import { useCats } from './visibleCats';

/** Adds the cats that the way to a perfect cat needs, which must not be given away. */
const markPlanned = memoizeLast((marks: BreedingMarks, plan: SevensPlan | null): BreedingMarks => {
  const [line] = plan?.lines ?? [];
  const needed = line ? catsIn(line) : new Set<number>();
  return { ...marks, isInPlan: ({ key }) => needed.has(key) };
});

const recommend = memoizeLast((cats: readonly Cat[], marks: BreedingMarks, grader: Grader) =>
  recommendActions(cats, findAvailableClasses(cats), marks, grader),
);

/** The player's marks, and which cats the way to a perfect cat needs. */
export function useMarksAndPlan(): BreedingMarks {
  return markPlanned(useBreedingMarks(), useSevensPlan().plan);
}

/** What to do with every cat in the house. */
export function useRecommendations(): Recommendations {
  return recommend(useCats(), useMarksAndPlan(), useGrader());
}
