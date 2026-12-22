import { findAvailableClasses } from '../core/adventure/classFit';
import type { Grader } from '../core/cats/grading';
import { memoizeLast } from '../core/memoizeLast';
import type { Cat } from '../core/model/cat';
import type { BreedingMarks } from '../core/recommendations/keepers';
import { recommendActions, type Recommendations } from '../core/recommendations/recommend';
import { useBreedingMarks } from './breedingMarks';
import { useGrader } from './grader';
import { useCats } from './visibleCats';

const recommend = memoizeLast((cats: readonly Cat[], marks: BreedingMarks, grader: Grader) =>
  recommendActions(cats, findAvailableClasses(cats), marks, grader),
);

/** What to do with every cat in the house. */
export function useRecommendations(): Recommendations {
  return recommend(useCats(), useBreedingMarks(), useGrader());
}
