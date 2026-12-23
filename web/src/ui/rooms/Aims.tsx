import { changeRoomSetup } from '../../state/roomPlan';
import { useSettingsStore } from '../../state/settingsStore';
import { showPage } from '../../state/viewStore';
import { RiskSelect } from '../pairs/RiskSelect';
import { Button } from '../shared/Button';
import { Checkbox } from '../shared/Checkbox';
import { NumberField } from '../shared/NumberField';
import { Select } from '../shared/Select';
import styles from './Aims.module.css';
import { AIM_NAMES } from './roomUseNames';

/** What the plan should aim for. Every change is used at once. */
export function Aims() {
  const { aim, maxRisk, minStats, keepsCouples } = useSettingsStore((state) => state.roomSetup);
  return (
    <section className={styles.aims} aria-label="Aims">
      <h2>Aims</h2>
      <Select label="Go for" options={AIM_NAMES} value={aim} onChange={(next) => changeRoomSetup({ aim: next })} />
      <RiskSelect value={maxRisk} onChange={(limit) => changeRoomSetup({ maxRisk: limit })} />
      <NumberField
        label="Lowest stat total"
        hint="Cats born below this don't breed"
        min={0}
        step={1}
        value={minStats}
        onChange={(least) => changeRoomSetup({ minStats: least })}
      />
      <Checkbox
        label="Keep couples together"
        isOn={keepsCouples}
        onChange={(isOn) => changeRoomSetup({ keepsCouples: isOn })}
      />
      <Button onClick={() => showPage('mutationPlanner')}>Choose traits</Button>
    </section>
  );
}
