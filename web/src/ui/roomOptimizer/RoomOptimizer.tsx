import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { useRoomPlan } from '../../state/roomPlan';
import { DetailsPanel } from '../details/DetailsPanel';
import layout from '../shared/Page.module.css';
import toolbar from '../toolbar/Toolbar.module.css';
import { MoveList } from './MoveList';
import { Outlooks } from './Outlooks';
import { RoomSection } from './RoomSection';
import { RoomSetupPanel } from './RoomSetupPanel';

/** Fewer kittens a night than this means that nothing is likely to happen for weeks. */
const HARDLY_ANY = 0.05;

function Plan({ plan }: { plan: RoomPlan }) {
  if (plan.rooms.length === 0) return <p className={layout.empty}>Choose a use for at least one room.</p>;
  return (
    <div className={layout.page}>
      {plan.planned.wanted < HARDLY_ANY && (
        <p data-tone="warn">Hardly any pair fits your limits. Try allowing more risk or a lower stat total.</p>
      )}
      <Outlooks plan={plan} />
      <section>
        <h2>Moves</h2>
        <MoveList plan={plan} />
      </section>
      {plan.rooms.map((room) => (
        <RoomSection key={room.id} room={room} />
      ))}
    </div>
  );
}

/** Works out which room each cat should sleep in. */
export function RoomOptimizer() {
  const { plan, isWorking, problem } = useRoomPlan();
  return (
    <div className={layout.columns}>
      <RoomSetupPanel />
      <div className={layout.column}>
        <header className={toolbar.toolbar}>
          <h2>Room optimizer</h2>
          <span className={toolbar.count} role="status">
            {isWorking ? 'Working out the best rooms' : plan && `${plan.moves.length} cats to move`}
          </span>
        </header>
        <div className={layout.scroller}>
          {problem !== null && <p className={layout.empty}>The rooms could not be worked out: {problem}</p>}
          {plan && <Plan plan={plan} />}
        </div>
        <DetailsPanel />
      </div>
    </div>
  );
}
