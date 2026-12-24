import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { moveCatsOnPc, usePcMoves } from '../../state/pcMoves';
import { useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { counted } from '../shared/format';
import styles from './MoveThem.module.css';

/** Moves the cats in the game itself, while it runs on the paired PC. */
export function MoveThem({ plan }: { plan: RoomPlan }) {
  const isPlaying = useSaveStore((state) => state.isFromPc && state.connection === 'live');
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const { isMoving, report } = usePcMoves();
  const left = plan.moves.filter(([key, room]) => catsByKey?.get(key)?.room !== room);
  if (!isPlaying || (left.length === 0 && !report)) return null;
  return (
    <div className={styles.moveThem}>
      {left.length > 0 && (
        <Button look="primary" disabled={isMoving} onClick={() => void moveCatsOnPc(left)}>
          {isMoving ? 'Moving' : 'Move them'}
        </Button>
      )}
      <span role="status">
        {report && report.moved > 0 && (
          <span data-tone="good">Moved {counted(report.moved, 'cat', 'cats')} in the game</span>
        )}
        {report?.problem && <span data-tone="bad">{report.problem}</span>}
      </span>
    </div>
  );
}
