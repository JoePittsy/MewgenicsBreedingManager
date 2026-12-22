import { roomName } from '../../core/cats/labels';
import { isRoomId } from '../../core/model/rooms';
import { useBreedingConditions, useRoomSummaries } from '../../state/breedingRoom';
import { changeSetting, useSettingsStore } from '../../state/settingsStore';
import { Select } from '../shared/Select';

const BEST = 'best';

/** Chooses the room whose stimulation and comfort are used to work out kittens. */
export function RoomSelect() {
  const rooms = useRoomSummaries().map(({ room }) => room);
  const chosen = useSettingsStore((state) => state.breedingRoom);
  const options = { [BEST]: 'Most stimulating', ...Object.fromEntries(rooms.map((room) => [room, roomName(room)])) };
  return (
    <Select<string>
      label="Room"
      options={options}
      value={chosen && rooms.includes(chosen) ? chosen : BEST}
      onChange={(room) => changeSetting('breedingRoom', isRoomId(room) ? room : null)}
    />
  );
}

/** What the chosen room does for a pair. */
export function RoomEffect() {
  const { stimulation, comfort } = useBreedingConditions();
  return (
    <p data-tone="quiet">
      Stimulation of {stimulation} decides what kittens inherit, and comfort of {comfort} how often cats breed. The comfort
      is for an uncrowded room.
    </p>
  );
}
