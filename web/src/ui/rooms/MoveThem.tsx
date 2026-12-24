import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { moveCatsOnPc, usePcOrders } from '../../state/pcOrders';
import { useIsPlaying, useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { counted } from '../shared/format';
import styles from './MoveThem.module.css';

/** Moves the cats in the game itself, while it runs on the paired PC. */
export function MoveThem({ plan }: { plan: RoomPlan }) {
  const isPlaying = useIsPlaying();
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  const busy = usePcOrders((state) => state.busy);
  const report = usePcOrders((state) => (state.report?.task === 'moves' ? state.report : null));
  const left = plan.moves.filter(([key, room]) => catsByKey?.get(key)?.room !== room);
  if (!isPlaying || (left.length === 0 && !report)) return null;
  return (
    <div className={styles.moveThem}>
      {left.length > 0 && (
        <Button look="primary" disabled={busy !== null} onClick={() => void moveCatsOnPc(left)}>
          {busy === 'moves' ? 'Moving' : 'Move them'}
        </Button>
      )}
      <span role="status">
        {report && report.done > 0 && (
          <span data-tone="good">Moved {counted(report.done, 'cat', 'cats')} in the game</span>
        )}
        {report?.problem && <span data-tone="bad">{report.problem}</span>}
      </span>
    </div>
  );
}
