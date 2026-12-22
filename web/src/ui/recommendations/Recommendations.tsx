import { type Action, ACTIONS } from '../../core/recommendations/recommend';
import { useRecommendations } from '../../state/recommendations';
import { LimitsButton } from '../dialogs/LimitsDialog';
import page from '../shared/Page.module.css';
import { RecommendationSection } from './RecommendationSection';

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
