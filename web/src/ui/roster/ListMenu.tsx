import { useIsPhone } from '../../state/screen';
import { changeSetting, toggleColumn, useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import { Menu } from '../shared/Menu';
import type { Column } from '../table/column';
import { NAME_COLUMN, NAME_PARTS, ROOM_COLUMN, SCORE_COLUMN } from '../table/columns';
import { ExportButtons } from '../table/ExportMenu';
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
  return OPTIONAL_COLUMNS.map(({ id, name }) => (
    <label key={id}>
      <input type="checkbox" checked={shown.includes(id)} onChange={() => toggleColumn(id)} />
      {name}
    </label>
  ));
}

/** What the list shows, and saving it as a file. On a phone, it also holds what doesn't fit beside the search. */
export function ListMenu({ rows, columns, context }: ListMenuProps) {
  const isPhone = useIsPhone();
  const group = useViewStore((state) => state.group);
  const { showTotalStats, smallRows } = useSettingsStore();
  const others = columns.filter((column) => column !== NAME_COLUMN);
  return (
    <Menu label={isPhone ? 'Sort and filter' : 'Columns and export'}>
      {isPhone ? (
        <div className={styles.choices}>
          <SortSelect />
          <RoomFilter />
          <MarkFilterSelect />
        </div>
      ) : (
        <label>
          <input type="checkbox" checked={smallRows} onChange={({ target }) => changeSetting('smallRows', target.checked)} />
          Small rows without pictures
        </label>
      )}
      <label title="Includes levelling, injuries and mutations.">
        <input
          type="checkbox"
          checked={showTotalStats}
          onChange={({ target }) => changeSetting('showTotalStats', target.checked)}
        />
        Stats as they are now, not at birth
      </label>
      <hr />
      {!isPhone && (
        <>
          <ColumnChoices />
          <hr />
        </>
      )}
      <ExportButtons
        name={`${GROUP_NAMES[group]} cats`}
        makeSheet={() => toSheet(rows, [NAME_COLUMN, ...NAME_PARTS, ...others], context)}
      />
    </Menu>
  );
}
