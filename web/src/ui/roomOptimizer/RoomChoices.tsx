import { roomName } from '../../core/cats/labels';
import type { RoomId } from '../../core/model/rooms';
import { chooseUses, type RoomChoice } from '../../core/planning/rooms/setup';
import { useRoomSummaries } from '../../state/breedingRoom';
import { chooseRoom } from '../../state/roomPlan';
import { useSettingsStore } from '../../state/settingsStore';
import inputs from '../shared/Input.module.css';
import { Select } from '../shared/Select';
import styles from './RoomChoices.module.css';
import { USE_NAMES } from './roomUseNames';

const LIMITS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 50];

interface LimitSelectProps {
  name: string;
  value: number | null;
  onChange(limit: number | null): void;
}

function LimitSelect({ name, value, onChange }: LimitSelectProps) {
  return (
    <select
      className={inputs.input}
      aria-label={`Most cats in ${name}`}
      value={value ?? ''}
      onChange={({ target }) => onChange(target.value === '' ? null : Number(target.value))}
    >
      <option value="">Any</option>
      {LIMITS.map((limit) => (
        <option key={limit} value={limit}>
          {limit}
        </option>
      ))}
    </select>
  );
}

function RoomRow({ room, choice }: { room: RoomId; choice: RoomChoice }) {
  const name = roomName(room);
  return (
    <li>
      <span>{name}</span>
      <Select
        label={`Use of ${name}`}
        hidesLabel
        options={USE_NAMES}
        value={choice.use}
        onChange={(use) => chooseRoom(room, { ...choice, use })}
      />
      <LimitSelect name={name} value={choice.limit} onChange={(limit) => chooseRoom(room, { ...choice, limit })} />
    </li>
  );
}

/** What each unlocked room is for, and how many cats may sleep there. */
export function RoomChoices() {
  const rooms = useRoomSummaries();
  const setup = useSettingsStore((state) => state.roomSetup);
  return (
    <ul className={styles.rooms}>
      <li aria-hidden>
        <span>Room</span>
        <span title="What to breed there. Other cats is for those that need not breed">Used for</span>
        <span>Most cats</span>
      </li>
      {[...chooseUses(rooms, setup)].map(([room, choice]) => (
        <RoomRow key={room} room={room} choice={choice} />
      ))}
    </ul>
  );
}
