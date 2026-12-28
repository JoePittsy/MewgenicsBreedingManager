import { changeProfile, chooseProfile, copyProfile, deleteProfile, useProfile } from '../../state/scoringProfiles';
import { useSettingsStore } from '../../state/settingsStore';
import { Button } from '../shared/Button';
import { ConfirmButton } from '../shared/ConfirmButton';
import inputs from '../shared/Input.module.css';
import { Menu } from '../shared/Menu';
import styles from './Scoring.module.css';

/** Switches between ways of scoring. Changes are kept as they are made. */
export function ProfileMenu() {
  const profiles = useSettingsStore((state) => state.profiles);
  const current = useProfile();
  return (
    <Menu label={`Profile: ${current.name || 'Unnamed'}`}>
      {profiles.map(({ id, name }) => (
        <label key={id}>
          <input type="radio" name="profile" checked={id === current.id} onChange={() => chooseProfile(id)} />
          {name || 'Unnamed'}
        </label>
      ))}
      <hr />
      <input
        className={inputs.input}
        aria-label="Profile name"
        value={current.name}
        onChange={({ target }) => changeProfile({ name: target.value })}
      />
      <div className={styles.buttons}>
        <Button title="Start a new profile from this one" onClick={copyProfile}>
          Copy
        </Button>
        <ConfirmButton
          label="Delete"
          confirmLabel="Delete for good"
          disabled={profiles.length < 2}
          onConfirm={deleteProfile}
        />
      </div>
    </Menu>
  );
}
