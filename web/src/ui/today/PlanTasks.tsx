import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { STATS } from '../../core/model/stats';
import { useRoomPlan } from '../../state/roomPlan';
import { useSevensPlan } from '../../state/sevensPlan';
import { showArea } from '../../state/viewStore';
import { useCatsByKey } from '../shared/CatLinks';
import { counted, inWords } from '../shared/format';
import { Task } from './Task';

/** Smaller differences are down to chance. */
const LEAST_CHANGE = 0.1;

function whyMove({ now, planned }: RoomPlan): string | null {
  if (planned.wanted - now.wanted >= LEAST_CHANGE) {
    return `${now.wanted.toFixed(1)} good kittens a night now, ${planned.wanted.toFixed(1)} after`;
  }
  if (now.unwanted - planned.unwanted >= LEAST_CHANGE) return 'Fewer unwanted kittens';
  return now.fights - planned.fights >= LEAST_CHANGE ? 'Fewer fights' : null;
}

/** Moving cats to better rooms. */
export function MoveTask() {
  const { plan, isWorking } = useRoomPlan();
  if (!plan) return isWorking && <Task title="Working out the best rooms" />;
  const { length } = plan.moves;
  if (length === 0) return null;
  return (
    <Task
      title={`Move ${counted(length, 'cat', 'cats')}`}
      action={{ name: 'See the plan', isMain: true, onClick: () => showArea('rooms') }}
    >
      {whyMove(plan)}
    </Task>
  );
}

/** The first step towards a cat that is 7 in every stat. */
export function PairTask() {
  const { plan, isWorking } = useSevensPlan();
  const [line] = plan?.lines ?? [];
  const parents = line?.steps[0]?.parents ?? [];
  const cats = useCatsByKey(parents.flatMap((parent) => ('cat' in parent ? [parent.cat] : [])));
  if (!plan) return isWorking && <Task title="Working out who to breed" />;
  const [first, second] = cats;
  if (!line || !first || !second) return null;
  const goal = line.reaches.length === STATS.length ? 'perfect cat' : `cat with ${inWords(line.reaches.length)} 7s`;
  return (
    <Task
      title={`Pair ${first.name} with ${second.name}`}
      cats={cats}
      action={{ name: 'See the steps', onClick: () => showArea('perfectPlanner') }}
    >
      Step 1 of {line.steps.length} to a {goal}
    </Task>
  );
}
