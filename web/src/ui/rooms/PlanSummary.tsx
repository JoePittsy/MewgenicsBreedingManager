import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { useLeaving } from '../../state/leaving';
import { useIsNarrow } from '../../state/screen';
import { counted } from '../shared/format';
import { Moves } from './Moves';
import { OutlookChange } from './OutlookChange';

/** Fewer kittens a night than this means that nothing is likely to happen for weeks. */
const HARDLY_ANY = 0.05;

/** What the plan takes for granted, if anything. */
function Assumptions() {
  const { donate, adventure } = useLeaving();
  const parts = [
    donate.length > 0 && `donating ${counted(donate.length, 'cat', 'cats')}`,
    adventure.length > 0 && `sending ${counted(adventure.length, 'cat', 'cats')} on an adventure`,
  ].filter(Boolean);
  return parts.length > 0 && <p data-tone="quiet">After {parts.join(' and ')}</p>;
}

/** What the plan does for the house. Starts with the moves if there is no room for them at the side. */
export function PlanSummary({ plan }: { plan: RoomPlan }) {
  const isNarrow = useIsNarrow();
  if (plan.rooms.length === 0) return null;
  return (
    <>
      <Assumptions />
      {isNarrow && plan.moves.length > 0 && <Moves plan={plan} />}
      <OutlookChange plan={plan} />
      {plan.planned.fitting < HARDLY_ANY && (
        <p data-tone="warn">Hardly any pairs fit. Allow more risk or a lower stat total.</p>
      )}
    </>
  );
}
