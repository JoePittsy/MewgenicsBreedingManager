import { useDeferredValue, useMemo, useState } from 'react';
import type { SortRule } from '../../core/cats/sorting';
import { familyOf } from '../../core/family/family';
import { findGoalPairs, type GoalPair } from '../../core/planning/goalPairs';
import type { Goal, GoalId } from '../../core/planning/goals';
import { useBreedingMarks } from '../../state/breedingMarks';
import { useBreedingConditions } from '../../state/breedingRoom';
import { useGoals } from '../../state/goals';
import { usePlannerStore } from '../../state/plannerStore';
import { useCats } from '../../state/visibleCats';
import { makePairContext } from '../pairs/pairColumns';
import { catsOfPair, PairGrid } from '../pairs/PairGrid';
import { RiskSelect } from '../pairs/RiskSelect';
import { RoomSelect } from '../pairs/RoomSelect';
import { useIsPhone } from '../../state/screen';
import { Button } from '../shared/Button';
import { Menu } from '../shared/Menu';
import layout from '../shared/Page.module.css';
import { Segments } from '../shared/Segments';
import { SidePanel } from '../shared/SidePanel';
import toolbar from '../toolbar/Toolbar.module.css';
import { goalPairColumns } from './goalPairColumns';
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

const GOAL_OPTIONS = (Object.entries(GOAL_NAMES) as [GoalId, string][]).map(([id, name]) => ({ id, name }));

function Limits() {
  const maxRisk = usePlannerStore((state) => state.maxRisk);
  return (
    <>
      <RiskSelect value={maxRisk} onChange={(limit) => usePlannerStore.setState({ maxRisk: limit })} />
      <RoomSelect />
    </>
  );
}

function GoalToolbar({ count, onChooseTraits }: { count: string; onChooseTraits(): void }) {
  const goalId = usePlannerStore((state) => state.goalId);
  const isPhone = useIsPhone();
  return (
    <div className={toolbar.toolbar}>
      <Segments
        label="Kind of kitten"
        options={GOAL_OPTIONS}
        value={goalId}
        onChange={(id) => usePlannerStore.setState({ goalId: id })}
      />
      {isPhone ? (
        <>
          <Button look="primary" onClick={onChooseTraits}>
            Choose traits
          </Button>
          <Menu label="Options">
            <Limits />
          </Menu>
        </>
      ) : (
        <Limits />
      )}
      <span className={toolbar.count} role="status">
        {count}
      </span>
    </div>
  );
}

function GoalPairs({ goal, pairs }: { goal: Goal; pairs: readonly GoalPair[] }) {
  const conditions = useBreedingConditions();
  const marks = useBreedingMarks();
  const [sort, setSort] = useState<readonly SortRule[]>([]);
  const context = useMemo(
    () => ({ ...makePairContext(conditions, marks), wishes: goal.wishes }),
    [conditions, marks, goal.wishes],
  );
  const columns = useMemo(() => goalPairColumns(goal.wishes), [goal.wishes]);
  return (
    <PairGrid
      label="Pairs"
      items={pairs}
      columns={columns}
      context={context}
      catsOf={catsOfPair}
      sort={sort}
      onSort={setSort}
      emptyText={
        isEmpty(goal)
          ? 'Choose the traits or stats you want, to see which pairs can pass them on.'
          : 'No pair can pass on what you want. Try allowing more risk.'
      }
    />
  );
}

/** Finds the pairs most likely to pass on the traits the player wants. */
export function MutationPlanner() {
  const goalId = usePlannerStore((state) => state.goalId);
  // The settings answer at once, and the pairs follow as soon as they are worked out.
  const goal = useDeferredValue(useGoals()[goalId]);
  const pairs = useGoalPairs(goal);
  const [isChoosing, setIsChoosing] = useState(false);
  return (
    <div className={layout.columns}>
      <SidePanel isOpen={isChoosing} closeLabel="Show the pairs" onClose={() => setIsChoosing(false)}>
        <GoalPanel goalId={goalId} />
      </SidePanel>
      <div className={layout.column}>
        <GoalToolbar count={describeCount(pairs, goal)} onChooseTraits={() => setIsChoosing(true)} />
        <WishTable goalId={goalId} />
        <div className={layout.framed}>
          <GoalPairs goal={goal} pairs={pairs} />
        </div>
      </div>
    </div>
  );
}
