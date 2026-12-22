import { useMemo } from 'react';
import { roomName } from '../../core/cats/labels';
import { type RoomSummary, summariseRoom, summariseRooms } from '../../core/house/roomStats';
import { HOUSE_STATS } from '../../core/model/houseStats';
import type { Save } from '../../core/model/save';
import tables from '../shared/Table.module.css';
import { STAT_NAMES, statValueTone } from './statNames';

interface RoomTableProps {
  save: Save;
  /** Null for the whole house. */
  chosen: string | null;
  onChoose(room: string | null): void;
}

interface RoomRowProps {
  name: string;
  summary: RoomSummary;
  isChosen: boolean;
  onChoose(): void;
}

function RoomRow({ name, summary: { cats, furniture, stats, crowding }, isChosen, onChoose }: RoomRowProps) {
  return (
    <tr aria-selected={isChosen} onClick={onChoose}>
      <td>
        <button type="button" onClick={onChoose}>
          {name}
        </button>
      </td>
      <td>{cats}</td>
      <td>{furniture}</td>
      {HOUSE_STATS.map((stat) => (
        <td key={stat} data-tone={statValueTone(stats[stat])}>
          {stats[stat]}
        </td>
      ))}
      <td>{crowding > 0 && `Crowding takes off ${crowding} comfort`}</td>
    </tr>
  );
}

/** Stats of each room, with the whole house first and storage last. */
export function RoomTable({ save, chosen, onChoose }: RoomTableProps) {
  const rooms = useMemo(() => summariseRooms(save), [save]);
  const storage = useMemo(() => summariseRoom('', save), [save]);
  const total = (field: (room: RoomSummary) => number) => rooms.reduce((sum, room) => sum + field(room), 0);
  return (
    <div className={tables.wide}>
      <table className={`${tables.table} ${tables.selectable}`}>
        <thead>
          <tr>
            {['Room', 'Cats', 'Items', ...HOUSE_STATS.map((stat) => STAT_NAMES[stat]), 'Notes'].map((heading) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr aria-selected={chosen === null} onClick={() => onChoose(null)}>
            <td>
              <button type="button" onClick={() => onChoose(null)}>
                Whole house
              </button>
            </td>
            <td>{total(({ cats }) => cats)}</td>
            <td>{save.furniture.length}</td>
            {HOUSE_STATS.map((stat) => (
              <td key={stat}>{stat === 'appeal' && total(({ stats }) => stats.appeal)}</td>
            ))}
            <td />
          </tr>
          {rooms.map((summary) => (
            <RoomRow
              key={summary.room}
              name={roomName(summary.room)}
              summary={summary}
              isChosen={chosen === summary.room}
              onChoose={() => onChoose(summary.room)}
            />
          ))}
          <tr aria-selected={chosen === ''} onClick={() => onChoose('')}>
            <td>
              <button type="button" onClick={() => onChoose('')}>
                Storage
              </button>
            </td>
            <td />
            <td>{storage.furniture}</td>
            {HOUSE_STATS.map((stat) => (
              <td key={stat} />
            ))}
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
