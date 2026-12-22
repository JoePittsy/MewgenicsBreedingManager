import { roomName } from '../../core/cats/labels';
import { isRoomId } from '../../core/model/rooms';
import { useBreedingConditions, useRoomSummaries } from '../../state/breedingRoom';
import { changeSetting, useSettingsStore } from '../../state/settingsStore';
import inputs from '../shared/Input.module.css';

/** Chooses the room whose stimulation and comfort are used to work out kittens. */
export function RoomSelect() {
  const rooms = useRoomSummaries();
  const chosen = useSettingsStore((state) => state.breedingRoom);
  const { stimulation, comfort } = useBreedingConditions();
  return (
    <label title="Stimulation decides what kittens inherit, and comfort how often cats breed. Comfort is for an uncrowded room">
      Room{' '}
      <select
        className={inputs.input}
        value={rooms.some(({ room }) => room === chosen) ? (chosen ?? '') : ''}
        onChange={({ target }) => changeSetting('breedingRoom', isRoomId(target.value) ? target.value : null)}
      >
        <option value="">Most stimulating</option>
        {rooms.map(({ room }) => (
          <option key={room} value={room}>
            {roomName(room)}
          </option>
        ))}
      </select>{' '}
      <span data-tone="quiet">
        Stimulation {stimulation}, comfort {comfort}
      </span>
    </label>
  );
}
