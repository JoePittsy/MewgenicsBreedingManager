import { useMemo } from 'react';
import { findAvailableClasses } from '../../core/adventure/classFit';
import { type Action, ACTIONS, recommendActions, type Recommendations as Groups } from '../../core/recommendations/recommend';
import { useBreedingMarks } from '../../state/breedingMarks';
import { useGrader } from '../../state/grader';
import { useCats } from '../../state/visibleCats';
import { LimitsButton } from '../dialogs/LimitsDialog';
import page from '../shared/Page.module.css';
import { RecommendationSection } from './RecommendationSection';

function useRecommendations(): Groups {
  const cats = useCats();
  const marks = useBreedingMarks();
  const grader = useGrader();
  return useMemo(() => recommendActions(cats, findAvailableClasses(cats), marks, grader), [cats, marks, grader]);
}

/** Sorts every cat in the house into keep, adventure, donate or no action. */
export function Recommendations() {
  const groups = useRecommendations();
  const count = (action: Action) => groups[action].length;
  const total = ACTIONS.reduce((sum, action) => sum + count(action), 0);
  return (
    <div className={page.page}>
      <div className={page.head}>
        <h1>Recommended actions</h1>
        <LimitsButton />
      </div>
      <p className={page.hint}>
        {total} cats in the house: keep {count('keep')}, send {count('adventure')} on an adventure, donate{' '}
        {count('donate')}. These are only suggestions.
      </p>
      {ACTIONS.map((action) => (
        <RecommendationSection key={action} action={action} items={groups[action]} />
      ))}
    </div>
  );
}
