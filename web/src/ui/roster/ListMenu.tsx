import { useIsPhone } from '../../state/screen';
import { changeSetting, toggleColumn, useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import { Menu } from '../shared/Menu';
import type { Column } from '../table/column';
import { NAME_COLUMN, NAME_PARTS, ROOM_COLUMN, SCORE_COLUMN } from '../table/columns';
import { ExportButtons, ExportMenu } from '../table/ExportMenu';
import type { Row, RowContext } from '../table/row';
import { toSheet } from '../table/toSheet';
import { TRAIT_COLUMNS } from '../table/traitColumns';
import { MarkFilterSelect, RoomFilter, SortSelect } from './Filters';
import { GROUP_NAMES } from './groupNames';
import styles from './Roster.module.css';

const OPTIONAL_COLUMNS = [SCORE_COLUMN, ROOM_COLUMN, ...TRAIT_COLUMNS];

interface ListMenuProps {
  rows: readonly Row[];
  columns: readonly Column[];
  context: RowContext;
}

function ColumnChoices() {
  const shown = useSettingsStore((state) => state.columns);
  return (
    <fieldset className={styles.columns}>
      <legend>Columns</legend>
      {OPTIONAL_COLUMNS.map(({ id, name }) => (
        <label key={id}>
          <input type="checkbox" checked={shown.includes(id)} onChange={() => toggleColumn(id)} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}

function SmallRows() {
  const smallRows = useSettingsStore((state) => state.smallRows);
  return (
    <label>
      <input type="checkbox" checked={smallRows} onChange={({ target }) => changeSetting('smallRows', target.checked)} />
      Small rows
    </label>
  );
}

function CurrentStats() {
  const showTotalStats = useSettingsStore((state) => state.showTotalStats);
  return (
    <label title="With levels, injuries and mutations">
      <input
        type="checkbox"
        checked={showTotalStats}
        onChange={({ target }) => changeSetting('showTotalStats', target.checked)}
      />
      Stats as they are now
    </label>
  );
}

/** What the list shows, and saving it as a file. On a phone, one menu holds all that doesn't fit beside the search. */
export function ListMenu({ rows, columns, context }: ListMenuProps) {
  const isPhone = useIsPhone();
  const group = useViewStore((state) => state.group);
  const others = columns.filter((column) => column !== NAME_COLUMN);
  const file = {
    name: `Cats (${GROUP_NAMES[group].toLowerCase()})`,
    makeSheet: () => toSheet(rows, [NAME_COLUMN, ...NAME_PARTS, ...others], context),
  };
  if (!isPhone) {
    return (
      <>
        <Menu label="View">
          <SmallRows />
          <CurrentStats />
          <hr />
          <ColumnChoices />
        </Menu>
        <ExportMenu {...file} />
      </>
    );
  }
  return (
    <Menu label="Sort and filter">
      <div className={styles.choices}>
        <SortSelect />
        <RoomFilter />
        <MarkFilterSelect />
      </div>
      <CurrentStats />
      <hr />
      <ExportButtons {...file} />
    </Menu>
  );
}
