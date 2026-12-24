import { useMemo } from 'react';
import { roomName } from '../../core/cats/labels';
import { type RoomSummary, summariseRoom, summariseRooms } from '../../core/house/roomStats';
import { HOUSE_STATS } from '../../core/model/houseStats';
import type { Save } from '../../core/model/save';
import tables from '../shared/Table.module.css';
import { STAT_NAMES, statValueTone } from './statNames';

function RoomRow({ summary: { room, cats, furniture, stats, crowding } }: { summary: RoomSummary }) {
  return (
    <tr>
      <th scope="row">{roomName(room)}</th>
      <td>{cats}</td>
      <td>{furniture}</td>
      {HOUSE_STATS.map((stat) => (
        <td key={stat} data-tone={statValueTone(stats[stat])}>
          {stats[stat]}
        </td>
      ))}
      <td>{crowding > 0 && `Crowded, -${crowding} comfort`}</td>
    </tr>
  );
}

/** A row for somewhere without stats of its own. */
function PlainRow({ name, cats, items, appeal }: { name: string; cats?: number; items: number; appeal?: number }) {
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{cats}</td>
      <td>{items}</td>
      {HOUSE_STATS.map((stat) => (
        <td key={stat}>{stat === 'appeal' && appeal}</td>
      ))}
      <td />
    </tr>
  );
}

/** Stats of each room, with the whole house first and storage last. */
export function RoomTable({ save }: { save: Save }) {
  const rooms = useMemo(() => summariseRooms(save), [save]);
  const stored = useMemo(() => summariseRoom('', save).furniture, [save]);
  const total = (field: (room: RoomSummary) => number) => rooms.reduce((sum, room) => sum + field(room), 0);
  return (
    <div className={tables.wide}>
      <table className={tables.table}>
        <thead>
          <tr>
            {['Room', 'Cats', 'Items', ...HOUSE_STATS.map((stat) => STAT_NAMES[stat]), 'Notes'].map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <PlainRow
            name="Whole house"
            cats={total(({ cats }) => cats)}
            items={save.furniture.length}
            appeal={total(({ stats }) => stats.appeal)}
          />
          {rooms.map((summary) => (
            <RoomRow key={summary.room} summary={summary} />
          ))}
          {stored > 0 && <PlainRow name="Storage" items={stored} />}
        </tbody>
      </table>
    </div>
  );
}
