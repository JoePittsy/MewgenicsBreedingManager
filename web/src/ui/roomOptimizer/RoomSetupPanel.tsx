import { changeRoomSetup } from '../../state/roomPlan';
import { useSettingsStore } from '../../state/settingsStore';
import { showPage } from '../../state/viewStore';
import { RiskSelect } from '../pairs/RiskSelect';
import { Button } from '../shared/Button';
import { Checkbox } from '../shared/Checkbox';
import { NumberField } from '../shared/NumberField';
import { Select } from '../shared/Select';
import fields from '../shared/Select.module.css';
import panel from '../shared/TabbedPanel.module.css';
import { RoomChoices } from './RoomChoices';
import { AIM_NAMES } from './roomUseNames';

/** What the plan should aim for. Every change is used at once. */
export function RoomSetupPanel() {
  const { aim, maxRisk, minStats, keepsCouples } = useSettingsStore((state) => state.roomSetup);
  return (
    <aside className={panel.panel} aria-label="Room setup">
      <div className={panel.content}>
        <RoomChoices />
        <Button onClick={() => showPage('mutationPlanner')}>Edit breeding goals</Button>
        <h3>Kittens</h3>
        <Select label="Go for" options={AIM_NAMES} value={aim} onChange={(next) => changeRoomSetup({ aim: next })} />
        <label className={fields.field}>
          <span>Risk to allow</span>
          <RiskSelect value={maxRisk} onChange={(limit) => changeRoomSetup({ maxRisk: limit })} />
        </label>
        <NumberField
          label="Lowest stat total to breed"
          hint="Cats with a lower total at birth are kept from breeding"
          min={0}
          step={1}
          value={minStats}
          onChange={(least) => changeRoomSetup({ minStats: least })}
        />
        <Checkbox
          label="Keep couples in love together"
          isOn={keepsCouples}
          onChange={(isOn) => changeRoomSetup({ keepsCouples: isOn })}
        />
      </div>
    </aside>
  );
}
