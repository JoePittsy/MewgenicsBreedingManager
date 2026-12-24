import { useState } from 'react';
import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import type { PlanState } from '../../state/planStore';
import { useRoomPlan } from '../../state/roomPlan';
import { counted } from '../shared/format';
import { Segments } from '../shared/Segments';
import { SplitPage } from '../shared/SplitPage';
import { Aims } from './Aims';
import { House } from './House';
import { Moves } from './Moves';
import { MoveThem } from './MoveThem';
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
  if (problem !== null) return "Couldn't plan the rooms";
  if (!plan) return 'Working out the best rooms';
  if (plan.rooms.length === 0) return 'Choose a use for at least one room';
  const { length } = plan.moves;
  if (length === 0) return 'Everyone is in the right room';
  return `${counted(length, 'cat', 'cats')} to move`;
}

/** Shows the house, and works out which room each cat should sleep in. */
export function Rooms() {
  const state = useRoomPlan();
  const { plan, isWorking, problem } = state;
  const [view, setView] = useState<View>('plan');
  const rooms = useRoomViews(plan, view === 'plan');
  return (
    <SplitPage
      isBusy={isWorking}
      sideLabel="Room plan"
      side={
        <>
          <h2>Move these cats</h2>
          {plan && <Moves plan={plan} />}
          <Aims />
        </>
      }
    >
      <header className={styles.head}>
        <h1>{titleOf(state)}</h1>
        {plan && <MoveThem plan={plan} />}
        <span role="status" data-tone="quiet">
          {isWorking && plan && 'Updating the plan'}
        </span>
        <Segments<View> label="How to show the house" options={VIEWS} value={view} onChange={setView} />
      </header>
      {problem !== null && <p data-tone="bad">{problem}</p>}
      {plan && plan.rooms.length > 0 && <OutlookChange plan={plan} />}
      {plan && plan.rooms.length > 0 && plan.planned.wanted < HARDLY_ANY && (
        <p data-tone="warn">Hardly any pairs fit. Allow more risk or a lower stat total.</p>
      )}
      <House rooms={rooms} />
    </SplitPage>
  );
}
