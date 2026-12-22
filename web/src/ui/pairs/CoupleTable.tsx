import type { Couple } from '../../core/breeding/couples';
import { whyNotPair } from '../../core/breeding/match';
import { roomName } from '../../core/cats/labels';
import { selectCats, useViewStore } from '../../state/viewStore';
import tables from '../shared/Table.module.css';
import { pairRooms } from './pairNotes';

function describePlace({ lover, loved, livesTogether }: Couple): string {
  if (livesTogether) return `Together in ${roomName(lover.room)}`;
  return loved.status === 'gone' ? `${loved.name} is gone` : `Apart: ${pairRooms(lover, loved)}`;
}

function CoupleRow({ couple }: { couple: Couple }) {
  const { lover, loved, isMutual, livesTogether } = couple;
  const isSelected = useViewStore(({ selected }) => selected.size === 2 && selected.has(lover.key) && selected.has(loved.key));
  const select = () => selectCats([lover.key, loved.key]);
  const isGone = loved.status === 'gone';
  return (
    <tr aria-selected={isSelected} onClick={select}>
      <td>
        <button type="button" onClick={select}>
          {lover.name}
        </button>
      </td>
      <td>{loved.name}</td>
      <td data-tone={isMutual ? 'good' : undefined}>{isMutual ? 'Mutual' : 'One way'}</td>
      <td data-tone={isGone ? 'quiet' : livesTogether ? undefined : 'warn'}>{describePlace(couple)}</td>
      <td>{isGone ? '' : whyNotPair(lover, loved)}</td>
    </tr>
  );
}

/** Cats that are in love. */
export function CoupleTable({ couples }: { couples: readonly Couple[] }) {
  return (
    <table className={`${tables.table} ${tables.list} ${tables.selectable}`}>
      <thead>
        <tr>
          {['Cat', 'Loves', 'Love', 'Where they live', 'Problems'].map((heading) => (
            <th key={heading}>{heading}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {couples.map((couple) => (
          <CoupleRow key={couple.lover.key} couple={couple} />
        ))}
      </tbody>
    </table>
  );
}
