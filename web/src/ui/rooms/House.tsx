import { FLOORS, type RoomId } from '../../core/model/rooms';
import styles from './House.module.css';
import { RoomCard } from './RoomCard';
import type { RoomView } from './useRoomViews';

/** The house as the game draws it, with a card for each room that is unlocked. */
export function House({ rooms }: { rooms: ReadonlyMap<RoomId, RoomView> }) {
  const floors = FLOORS.map((ids) => ids.flatMap((id) => rooms.get(id) ?? [])).filter((floor) => floor.length > 0);
  return (
    <div>
      <svg className={styles.roof} viewBox="0 0 1000 56" preserveAspectRatio="none" aria-hidden>
        <path d="M14 56 L150 6 L858 2 L988 56 Z" />
      </svg>
      <div className={styles.house}>
        {floors.map((floor) => (
          <div key={floor[0]?.id} className={styles.floor}>
            {floor.map((view) => (
              <RoomCard key={view.id} view={view} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
