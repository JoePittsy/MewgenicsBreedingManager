import { useDeferredValue, useMemo } from 'react';
import { familyOf } from '../../core/family/family';
import { findGoalPairs, type GoalPair } from '../../core/planning/goalPairs';
import type { Goal } from '../../core/planning/goals';
import { useBreedingMarks } from '../../state/breedingMarks';
import { useBreedingConditions } from '../../state/breedingRoom';
import { useGoals } from '../../state/goals';
import { usePlannerStore } from '../../state/plannerStore';
import { useCats } from '../../state/visibleCats';
import { DetailsPanel } from '../details/DetailsPanel';
import { RiskSelect } from '../pairs/RiskSelect';
import { RoomSelect } from '../pairs/RoomSelect';
import layout from '../shared/Page.module.css';
import toolbar from '../toolbar/Toolbar.module.css';
import { GoalPairTable } from './GoalPairTable';
import { GoalPanel } from './GoalPanel';
import { GOAL_NAMES } from './wishNames';
import { WishTable } from './WishTable';

const NO_PAIRS: readonly GoalPair[] = [];

function isEmpty({ wishes, stats }: Goal): boolean {
  return stats.length === 0 && Object.keys(wishes).length === 0;
}

function useGoalPairs(goal: Goal): readonly GoalPair[] {
  const cats = useCats();
  const marks = useBreedingMarks();
  const { stimulation } = useBreedingConditions();
  const maxRisk = usePlannerStore((state) => state.maxRisk);
  return useMemo(() => {
    if (isEmpty(goal)) return NO_PAIRS;
    return findGoalPairs({ cats, family: familyOf(cats), stimulation, marks, goal, maxRisk });
  }, [cats, stimulation, marks, goal, maxRisk]);
}

function describeCount(pairs: readonly GoalPair[], { wishes }: Goal): string {
  const wanted = Object.keys(wishes).filter((key) => (wishes[key] as number) > 0);
  const complete = pairs.filter(({ odds }) => wanted.every((key) => odds.has(key))).length;
  const count = `${pairs.length.toLocaleString()} pairs`;
  return wanted.length > 1 ? `${count}, ${complete.toLocaleString()} can pass on all you want` : count;
}

/** Finds the pairs most likely to pass on the traits the player wants. */
export function MutationPlanner() {
  const { goalId, maxRisk } = usePlannerStore();
  // The settings answer at once, and the pairs follow as soon as they are worked out.
  const goal = useDeferredValue(useGoals()[goalId]);
  const pairs = useGoalPairs(goal);
  return (
    <div className={layout.columns}>
      <GoalPanel />
      <div className={layout.column}>
        <header className={toolbar.toolbar}>
          <h2>{GOAL_NAMES[goalId]} pairs</h2>
          <span className={toolbar.count}>{describeCount(pairs, goal)}</span>
          <RoomSelect />
          <RiskSelect value={maxRisk} onChange={(limit) => usePlannerStore.setState({ maxRisk: limit })} />
        </header>
        <WishTable goalId={goalId} />
        <div className={layout.scroller}>
          {pairs.length > 0 && <GoalPairTable pairs={pairs} wishes={goal.wishes} />}
          {pairs.length === 0 && (
            <p className={layout.empty}>
              {isEmpty(goal)
                ? 'Pick the traits or stats you want on the left to see which pairs can pass them on.'
                : 'No pair can pass on what you want. Try allowing more risk.'}
            </p>
          )}
        </div>
        <DetailsPanel />
      </div>
    </div>
  );
}
