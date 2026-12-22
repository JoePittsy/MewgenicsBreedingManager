import { changeSetting, toggleColumn, useSettingsStore } from '../../state/settingsStore';
import { Icon } from '../shared/Icon';
import { COLUMNS } from '../table/columns';
import styles from './Header.module.css';

export function ColumnMenu() {
  const hidden = useSettingsStore((state) => state.hiddenColumns);
  const showCurrentStats = useSettingsStore((state) => state.showCurrentStats);
  return (
    <details className={styles.menu}>
      <summary>
        <Icon name="columns" />
        Columns
      </summary>
      <div className={styles.menuItems}>
        <label title="Includes levelling and injuries. Mutation bonuses are not included yet.">
          <input
            type="checkbox"
            checked={showCurrentStats}
            onChange={({ target }) => changeSetting('showCurrentStats', target.checked)}
          />
          Current stats, not birth
        </label>
        <hr />
        {COLUMNS.filter((column) => !column.isFixed).map(({ id, name }) => (
          <label key={id}>
            <input type="checkbox" checked={!hidden.includes(id)} onChange={() => toggleColumn(id)} />
            {name}
          </label>
        ))}
      </div>
    </details>
  );
}
