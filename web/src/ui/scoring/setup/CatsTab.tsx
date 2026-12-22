import { roomName } from '../../../core/cats/labels';
import type { StatBasis } from '../../../core/scoring/statBasis';
import { toggled } from '../../../core/toggled';
import { changeDetailed, changeProfile, useProfile } from '../../../state/scoringProfiles';
import { useSettingsStore } from '../../../state/settingsStore';
import { useCats, useRooms } from '../../../state/visibleCats';
import { Select } from '../../shared/Select';
import { Checkbox } from '../../shared/Checkbox';
import styles from './Setup.module.css';

const BASES: Record<StatBasis, string> = {
  birth: 'At birth',
  mutated: 'At birth, with mutations',
  now: 'As they are now',
};

function RoomChoice() {
  const { rooms } = useProfile();
  const all = useRooms();
  const cats = useCats();
  return (
    <>
      <Checkbox label="Whole house" isOn={rooms === null} onChange={(isOn) => changeProfile({ rooms: isOn ? null : [] })} />
      {all.map((room) => (
        <Checkbox
          key={room}
          label={`${roomName(room)} (${cats.filter((cat) => cat.status === 'house' && cat.room === room).length})`}
          isOn={rooms?.includes(room) ?? true}
          onChange={() => changeProfile({ rooms: toggled(rooms ?? all, room) })}
        />
      ))}
    </>
  );
}

/** Which cats are scored, and what they are compared with. */
export function CatsTab() {
  const { skipsKittens, detailed } = useProfile();
  const isDetailed = useSettingsStore((state) => state.scoreView.mode === 'detailed');
  return (
    <>
      <section>
        <h3>{isDetailed ? 'Cats in scope' : 'Cats to list'}</h3>
        {isDetailed && (
          <p className={styles.hint}>Scores show what a cat adds to these. Pick your breeding rooms to compare with those.</p>
        )}
        <RoomChoice />
      </section>
      <section>
        <h3>Options</h3>
        <Checkbox
          label="Leave out kittens"
          isOn={skipsKittens}
          onChange={(isOn) => changeProfile({ skipsKittens: isOn })}
        />
        {isDetailed && (
          <>
            <Checkbox
              label="Hide cats that are not in scope"
              isOn={detailed.hidesOthers}
              onChange={(isOn) => changeDetailed({ hidesOthers: isOn })}
            />
            <Select
              label="Stats to use"
              options={BASES}
              value={detailed.basis}
              onChange={(basis) => changeDetailed({ basis })}
            />
          </>
        )}
      </section>
    </>
  );
}
