import { useSaveStore } from '../../state/saveStore';
import page from '../shared/Page.module.css';
import { ItemTable } from './ItemTable';
import { RoomTable } from './RoomTable';

/** What each room's furniture adds up to, and every piece the player owns. */
export function Furniture() {
  const save = useSaveStore((state) => state.open?.save);
  if (!save) return null;
  return (
    <div className={page.page}>
      <h1>Comfort by room</h1>
      <p className={page.hint}>Each cat after the fourth costs its room 1 comfort.</p>
      <RoomTable save={save} />
      <ItemTable items={save.furniture} />
    </div>
  );
}
