import { useState } from 'react';
import type { RoomPlan } from '../../core/planning/rooms/planRooms';
import { useIsNarrow } from '../../state/screen';
import { Button } from '../shared/Button';
import { CatLinks } from '../shared/CatLinks';
import styles from './Moves.module.css';
import { type Trip, useTrips } from './useTrips';

/** More would push the settings below out of sight. */
const MOST_TRIPS = 4;
const MOST_CATS = 4;

function TripItem({ trip: { from, to, cats } }: { trip: Trip }) {
  const [isOpen, setIsOpen] = useState(false);
  // Hiding a single cat would save no space.
  const isShort = isOpen || cats.length <= MOST_CATS + 1;
  const Heading = useIsNarrow() ? 'h2' : 'h3'; // Right below the title of the page there.
  return (
    <li>
      <Heading className={styles.trip}>
        {from}
        <svg viewBox="0 0 26 14" role="img" aria-label="to">
          <path d="M2 7h20M16 2l6 5-6 5" />
        </svg>
        {to}
      </Heading>
      <CatLinks keys={isShort ? cats : cats.slice(0, MOST_CATS)} />
      {!isShort && (
        <button type="button" className={styles.more} onClick={() => setIsOpen(true)}>
          and {cats.length - MOST_CATS} more
        </button>
      )}
    </li>
  );
}

/** Which cats to move in the game. */
export function Moves({ plan }: { plan: RoomPlan }) {
  const [showsAll, setShowsAll] = useState(false);
  const trips = useTrips(plan);
  if (trips.length === 0) return <p data-tone="good">Nobody to move</p>;
  const shown = showsAll ? trips : trips.slice(0, MOST_TRIPS);
  return (
    <>
      <ol className={styles.moves} aria-label="Moves">
        {shown.map((trip) => (
          <TripItem key={`${trip.from} ${trip.to}`} trip={trip} />
        ))}
      </ol>
      {shown.length < trips.length && (
        <Button onClick={() => setShowsAll(true)}>Show all {plan.moves.length} moves</Button>
      )}
    </>
  );
}
