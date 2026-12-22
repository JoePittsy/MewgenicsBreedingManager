import type { GoalId } from '../../core/planning/goals';
import { STATS } from '../../core/model/stats';
import { toggled } from '../../core/toggled';
import { changeGoal, useGoals } from '../../state/goals';
import { usePlannerStore } from '../../state/plannerStore';
import { TabbedPanel } from '../shared/TabbedPanel';
import { TraitList } from '../traits/TraitList';
import styles from './GoalPanel.module.css';
import { GOAL_NAMES } from './wishNames';
import { WishSelect } from './WishSelect';

function StatToggles({ goalId }: { goalId: GoalId }) {
  const { stats } = useGoals()[goalId];
  return (
    <section>
      <h3>Stats that matter most</h3>
      <div className={styles.stats}>
        {STATS.map((stat) => (
          <button
            key={stat}
            type="button"
            aria-pressed={stats.includes(stat)}
            onClick={() => changeGoal(goalId, { stats: toggled(stats, stat) })}
          >
            {stat}
          </button>
        ))}
      </div>
    </section>
  );
}

/** What the player wants from each kind of kitten. The Room optimizer uses the same goals. */
export function GoalPanel() {
  const goalId = usePlannerStore((state) => state.goalId);
  const { wishes } = useGoals()[goalId];
  return (
    <TabbedPanel
      label="Breeding goals"
      tabs={GOAL_NAMES}
      current={goalId}
      onChange={(id) => usePlannerStore.setState({ goalId: id })}
    >
      <StatToggles goalId={goalId} />
      <section>
        <h3>Traits</h3>
        <TraitList isDone={({ key }) => key in wishes}>
          {(trait) => <WishSelect goalId={goalId} trait={trait} />}
        </TraitList>
      </section>
    </TabbedPanel>
  );
}
