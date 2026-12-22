import { useMemo } from 'react';
import { findAvailableClasses } from '../../core/adventure/classFit';
import { type Action, ACTIONS, recommendActions, type Recommendations as Groups } from '../../core/recommendations/recommend';
import type { Cat } from '../../core/model/cat';
import { useGameData } from '../../state/gameData';
import { useNotesStore } from '../../state/notesStore';
import { useCats } from '../../state/visibleCats';
import type { Mark } from '../../storage/notes';
import styles from './Recommendations.module.css';
import { RecommendationSection } from './RecommendationSection';

function useRecommendations(): Groups {
  const cats = useCats();
  const notes = useNotesStore((state) => state.notes);
  const classes = useGameData((state) => state.classes);
  return useMemo(() => {
    const isMarked = (mark: Mark) => (cat: Cat) => notes[cat.id]?.marks.includes(mark) ?? false;
    return recommendActions(cats, findAvailableClasses(cats, classes), {
      isMustBreed: isMarked('mustBreed'),
      isBlocked: isMarked('blocked'),
    });
  }, [cats, notes, classes]);
}

/** Sorts every cat in the house into keep, adventure, donate or no action. */
export function Recommendations() {
  const groups = useRecommendations();
  const hasClasses = useGameData((state) => state.classes.length > 0);
  const count = (action: Action) => groups[action].length;
  const total = ACTIONS.reduce((sum, action) => sum + count(action), 0);
  return (
    <div className={styles.page}>
      <h1>Recommended actions</h1>
      <p className={styles.hint}>
        {total} cats in the house: keep {count('keep')}, send {count('adventure')} on an adventure, donate{' '}
        {count('donate')}. These are only suggestions.
      </p>
      {ACTIONS.map((action) => (
        <RecommendationSection key={action} action={action} items={groups[action]} hasClasses={hasClasses} />
      ))}
    </div>
  );
}
