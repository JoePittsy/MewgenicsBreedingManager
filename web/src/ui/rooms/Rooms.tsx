import { useState } from 'react';
import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import type { PlanState } from '../../state/planStore';
import { useRoomPlan } from '../../state/roomPlan';
import { useViewStore } from '../../state/viewStore';
import { Segments } from '../shared/Segments';
import { Aims } from './Aims';
import { House } from './House';
import { Moves } from './Moves';
import { OutlookChange } from './OutlookChange';
import styles from './Rooms.module.css';
import { useRoomViews } from './useRoomViews';

/** Fewer kittens a night than this means that nothing is likely to happen for weeks. */
const HARDLY_ANY = 0.05;

type View = 'now' | 'plan';
const VIEWS: readonly { id: View; name: string }[] = [
  { id: 'now', name: 'Now' },
  { id: 'plan', name: 'With the plan' },
];

function titleOf({ plan, problem }: PlanState<RoomPlan>): string {
  if (problem !== null) return 'The rooms could not be worked out';
  if (!plan) return 'Working out the best rooms';
  if (plan.rooms.length === 0) return 'Choose a use for at least one room';
  const { length } = plan.moves;
  if (length === 0) return 'Every cat is where it should be';
  return `A better house in ${length} ${length === 1 ? 'move' : 'moves'}`;
}

/** Shows the house, and works out which room each cat should sleep in. */
export function Rooms() {
  const state = useRoomPlan();
  const { plan, isWorking, problem } = state;
  const [view, setView] = useState<View>('plan');
  const rooms = useRoomViews(plan, view === 'plan');
  // The details of a cat take the place of the moves, so that the house keeps its size.
  const hasDetails = useViewStore(({ selected }) => selected.size > 0);
  return (
    <div className={styles.layout} aria-busy={isWorking}>
      <div className={styles.house}>
        <header className={styles.head}>
          <h1>{titleOf(state)}</h1>
          <span role="status" data-tone="quiet">
            {isWorking && plan && 'Updating the plan'}
          </span>
          <Segments<View> label="How to show the house" options={VIEWS} value={view} onChange={setView} />
        </header>
        {problem !== null && <p data-tone="bad">{problem}</p>}
        {plan && plan.rooms.length > 0 && <OutlookChange plan={plan} />}
        {plan && plan.rooms.length > 0 && plan.planned.wanted < HARDLY_ANY && (
          <p data-tone="warn">Hardly any pair fits your limits. Try allowing more risk or a lower stat total.</p>
        )}
        <House rooms={rooms} />
      </div>
      <aside className={styles.panel} aria-label="Room plan" hidden={hasDetails}>
        <h2>Move these cats</h2>
        {plan && <Moves plan={plan} />}
        <Aims />
      </aside>
    </div>
  );
}
