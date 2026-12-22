import { changeSetting, toggleColumn, useSettingsStore } from '../../state/settingsStore';
import { Menu } from '../shared/Menu';
import { COLUMNS, NAME_COLUMN } from '../table/columns';

const OPTIONAL_COLUMNS = COLUMNS.filter((column) => column.id !== NAME_COLUMN);

export function ColumnMenu() {
  const hidden = useSettingsStore((state) => state.hiddenColumns);
  const showTotalStats = useSettingsStore((state) => state.showTotalStats);
  return (
    <Menu label="Columns">
      <label title="Counts levelling and injuries too. Mutation bonuses are not included yet.">
        <input
          type="checkbox"
          checked={showTotalStats}
          onChange={({ target }) => changeSetting('showTotalStats', target.checked)}
        />
        Show total stats, not base
      </label>
      <hr />
      {OPTIONAL_COLUMNS.map(({ id, name }) => (
        <label key={id}>
          <input type="checkbox" checked={!hidden.includes(id)} onChange={() => toggleColumn(id)} />
          {name}
        </label>
      ))}
    </Menu>
  );
}
