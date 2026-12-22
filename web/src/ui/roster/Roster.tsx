import { useIsPhone } from '../../state/screen';
import { useViewStore } from '../../state/viewStore';
import { useGroupCounts } from '../../state/visibleCats';
import { LimitsButton } from '../dialogs/LimitsDialog';
import page from '../shared/Page.module.css';
import { CatGrid } from '../table/CatGrid';
import { ROW_HEIGHT, SMALL_ROW_HEIGHT } from '../table/sizes';
import { useRowContext, useRows, useShownColumns } from '../table/useRows';
import toolbar from '../toolbar/Toolbar.module.css';
import { GroupPicker, MarkFilterSelect, RoomFilter, SearchBox, SortSelect } from './Filters';
import { ListMenu } from './ListMenu';
import styles from './Roster.module.css';
import { SuggestParty } from './SuggestParty';

/** The list of cats. */
export function Roster() {
  const context = useRowContext();
  const rows = useRows(context);
  const columns = useShownColumns();
  const { group, sort } = useViewStore();
  const isPhone = useIsPhone();
  const groupSize = useGroupCounts()[group];
  const isGraded = group === 'exceptional' || group === 'donation';
  return (
    <>
      <div className={toolbar.toolbar}>
        <GroupPicker />
        {isGraded && <LimitsButton />}
        {group === 'fightClub' && <SuggestParty rows={rows} classes={context.classes} />}
      </div>
      <div className={`${toolbar.toolbar} ${styles.filters}`}>
        <SearchBox />
        {!isPhone && (
          <>
            <RoomFilter />
            <MarkFilterSelect />
            <SortSelect />
          </>
        )}
        <span className={toolbar.count} role="status">
          {rows.length < groupSize && `${rows.length} of ${groupSize}`}
        </span>
        <ListMenu rows={rows} columns={columns} context={context} />
      </div>
      <div className={page.framed}>
        <CatGrid
          label="Cats"
          items={rows}
          columns={columns}
          context={context}
          sort={sort}
          onSort={(rules) => useViewStore.setState({ sort: rules })}
          rowHeight={context.smallRows ? SMALL_ROW_HEIGHT : ROW_HEIGHT}
          emptyText="No cats match. Try another filter or clear the search."
        />
      </div>
    </>
  );
}
