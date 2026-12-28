import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { moveCatsOnPc, NOT_CONNECTED, usePcOrders } from '../../state/pcOrders';
import { useIsPlaying, useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { counted } from '../shared/format';
import styles from './MoveThem.module.css';

const useReport = () => usePcOrders(({ report }) => (report?.task === 'moves' ? report : null));

/** Moves these cats in the game itself. */
function MoveButton({ moves }: { moves: RoomPlan['moves'] }) {
  const isPlaying = useIsPlaying();
  const busy = usePcOrders((state) => state.busy);
  return (
    <Button look="primary" disabled={!isPlaying || busy !== null} onClick={() => void moveCatsOnPc(moves)}>
      {busy === 'moves' ? 'Moving' : 'Move them'}
    </Button>
  );
}

/** How moving them went, or why that can't be done now. */
function Outcome({ isDone }: { isDone: boolean }) {
  const isPlaying = useIsPlaying();
  const report = useReport();
  return (
    <span role="status">
      {report && report.done > 0 && (
        <span data-tone="good">Moved {counted(report.done, 'cat', 'cats')} in the game</span>
      )}
      {isPlaying && report?.problem && <span data-tone="bad">{report.problem}</span>}
      {!isPlaying && !isDone && <span data-tone="quiet">{NOT_CONNECTED}</span>}
    </span>
  );
}

/** Carries out the plan in the game on the paired PC. There is nothing to move in any other save. */
export function MoveThem({ plan }: { plan: RoomPlan }) {
  const isFromPc = useSaveStore((state) => state.isFromPc);
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const hasReport = useReport() !== null;
  const left = plan.moves.filter(([key, room]) => catsByKey?.get(key)?.room !== room);
  const isDone = left.length === 0;
  if (!isFromPc || (isDone && !hasReport)) return null;
  return (
    <div className={styles.moveThem}>
      {!isDone && <MoveButton moves={left} />}
      <Outcome isDone={isDone} />
    </div>
  );
}
