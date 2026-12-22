import { STATS } from '../../core/model/stats';
import type { GoalId } from '../../core/planning/goals';
import { toggled } from '../../core/toggled';
import { changeGoal, useGoals } from '../../state/goals';
import { StatIcon } from '../shared/StatIcon';
import panel from '../shared/TabbedPanel.module.css';
import { TraitList } from '../traits/TraitList';
import styles from './GoalPanel.module.css';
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
            <StatIcon stat={stat} />
          </button>
        ))}
      </div>
    </section>
  );
}

/** What the player wants from a kind of kitten. The rooms are planned by the same goals. */
export function GoalPanel({ goalId }: { goalId: GoalId }) {
  const { wishes } = useGoals()[goalId];
  return (
    <aside className={panel.panel} aria-label="Breeding goals">
      <div className={panel.content}>
        <StatToggles goalId={goalId} />
        <section>
          <h3>Traits</h3>
          <TraitList isDone={({ key }) => key in wishes}>
            {(trait) => <WishSelect goalId={goalId} trait={trait} />}
          </TraitList>
        </section>
      </div>
    </aside>
  );
}
