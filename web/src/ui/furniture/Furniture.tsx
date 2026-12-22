import { useState } from 'react';
import { useSaveStore } from '../../state/saveStore';
import page from '../shared/Page.module.css';
import { ItemTable } from './ItemTable';
import { RoomTable } from './RoomTable';

/** What each room's furniture adds up to, and every piece the player owns. */
export function Furniture() {
  const save = useSaveStore((state) => state.open?.save);
  /** Null for every room, and an empty string for storage. */
  const [room, setRoom] = useState<string | null>(null);
  if (!save) return null;
  return (
    <div className={page.page}>
      <h1>Furniture</h1>
      <p className={page.hint}>
        Choose a room to see only its furniture. Each cat after the fourth takes 1 comfort off its room. Appeal counts
        for the whole house.
      </p>
      <RoomTable save={save} chosen={room} onChoose={setRoom} />
      <ItemTable items={save.furniture} room={room} />
    </div>
  );
}
