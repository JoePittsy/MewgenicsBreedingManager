import { useState } from 'react';
import { roomName } from '../../core/cats/labels';
import { canBreedAt } from '../../core/genetics/attraction';
import { chooseRoom } from '../../state/roomPlan';
import { Button } from '../shared/Button';
import { averaged } from '../shared/format';
import { Select } from '../shared/Select';
import { LikelyPairs } from './LikelyPairs';
import styles from './RoomCard.module.css';
import { RoomCats } from './RoomCats';
import { USE_NAMES } from './roomUseNames';
import type { RoomView } from './useRoomViews';

const LIMITS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 50];
const NONE = 'None';
/** The words keep the options in order, which plain numbers would not. */
const LIMIT_NAMES = { [NONE]: NONE, ...Object.fromEntries(LIMITS.map((limit) => [`${limit} cats`, `${limit} cats`])) };

function CatCount({ now, then }: Pick<RoomView, 'now' | 'then'>) {
  return (
    <p className={styles.count}>
      {now !== then && `${now} now, `}
      <b>{then}</b> {now === then ? (now === 1 ? 'cat' : 'cats') : 'after'}
    </p>
  );
}

function Mood({ view: { comfort, stimulation, planned } }: { view: RoomView }) {
  return (
    <p className={styles.mood}>
      <span>
        Comfort <b data-tone={comfort < 0 ? 'bad' : undefined}>{comfort}</b>
        {!canBreedAt(comfort) && ', too low for kittens'}
      </span>
      <span>
        Stimulation <b data-tone={stimulation < 0 ? 'bad' : undefined}>{stimulation}</b>
      </span>
      {planned && canBreedAt(comfort) && (
        <span title="Good kittens a night">
          Kittens <b>{averaged(planned.outlook.wanted)}</b>
        </span>
      )}
    </p>
  );
}

/** What the room is for, and how many cats may sleep there. */
function Choices({ view: { id, choice } }: { view: RoomView }) {
  const name = roomName(id);
  const { use, limit } = choice;
  return (
    <div className={styles.choices}>
      <span>Use for</span>
      <Select
        label={`Use of ${name}`}
        hidesLabel
        options={USE_NAMES}
        value={use}
        onChange={(next) => chooseRoom(id, { ...choice, use: next })}
      />
      <span>Cat limit</span>
      <Select<string>
        label={`Most cats in ${name}`}
        hidesLabel
        options={LIMIT_NAMES}
        value={limit === null ? NONE : `${limit} cats`}
        onChange={(next) => chooseRoom(id, { ...choice, limit: next === NONE ? null : parseInt(next, 10) })}
      />
    </div>
  );
}

/** One room of the house: who is in it, what it is like there, and what it is for. */
export function RoomCard({ view }: { view: RoomView }) {
  const [showsPairs, setShowsPairs] = useState(false);
  const pairs = view.planned?.pairs ?? [];
  return (
    <section className={styles.room} aria-label={roomName(view.id)}>
      <header className={styles.line}>
        <h2>{roomName(view.id)}</h2>
        <CatCount now={view.now} then={view.then} />
      </header>
      <RoomCats view={view} />
      <div className={styles.line}>
        <Mood view={view} />
        {pairs.length > 0 && (
          <Button isSmall pressed={showsPairs} onClick={() => setShowsPairs(!showsPairs)}>
            Likely pairs
          </Button>
        )}
      </div>
      {showsPairs && pairs.length > 0 && <LikelyPairs pairs={pairs} />}
      <Choices view={view} />
    </section>
  );
}
