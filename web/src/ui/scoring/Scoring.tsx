import { useMemo, useState } from 'react';
import { sortBy } from '../../core/cats/sorting';
import { changeScoreView } from '../../state/scoreView';
import { useScores } from '../../state/scores';
import { useProfile } from '../../state/scoringProfiles';
import { useIsPhone } from '../../state/screen';
import { useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import page from '../shared/Page.module.css';
import { SidePanel } from '../shared/SidePanel';
import { CatGrid } from '../table/CatGrid';
import { toSheet } from '../table/toSheet';
import { ROW_HEIGHT, SMALL_ROW_HEIGHT } from '../table/sizes';
import { findPeaks, type ScoreContext } from './points';
import { forExport, listColumns, SCORE_COLUMN } from './scoreColumns';
import { ScoringToolbar } from './ScoringToolbar';
import { SetupPanel } from './setup/SetupPanel';

function useScoreTable() {
  const scores = useScores();
  const profile = useProfile();
  const view = useSettingsStore((state) => state.scoreView);
  const sort = useViewStore((state) => state.scoreSort);
  const smallRows = useSettingsStore((state) => state.smallRows);
  const { lowScore } = profile.simple;
  const context = useMemo((): ScoreContext => {
    const totals = scores.map(({ total }) => total).sort((a, b) => a - b);
    return { view, peaks: findPeaks(scores), totals, lowScore, smallRows };
  }, [scores, view, lowScore, smallRows]);
  const isPhone = useIsPhone(); // Its rows have a line for the stats.
  const columns = useMemo(() => listColumns(profile, context, isPhone), [profile, context, isPhone]);
  const items = useMemo(() => {
    const byId = new Map(columns.map((column) => [column.id, column]));
    // Settles ties, and stands in for a column that is no longer shown.
    const rules = [...sort, { column: SCORE_COLUMN, descending: true }];
    return sortBy(scores, rules, (score, id) => byId.get(id)?.sortValue(score, context) ?? null);
  }, [scores, sort, columns, context]);
  return { items, columns, context, sort };
}

/** Whether the setup is open. It starts closed, and stays open between visits except on a phone, where it covers the scores. */
function useSetup(isKeptOpen: boolean) {
  const isPhone = useIsPhone();
  const [isOpenOnPhone, setIsOpenOnPhone] = useState(false);
  return {
    isOpen: isPhone ? isOpenOnPhone : isKeptOpen,
    toggle: () => (isPhone ? setIsOpenOnPhone(!isOpenOnPhone) : changeScoreView({ showsSetup: !isKeptOpen })),
  };
}

/** Ranks the cats in the house by what matters to the player. */
export function Scoring() {
  const { items, columns, context, sort } = useScoreTable();
  const { mode } = context.view;
  const setup = useSetup(context.view.showsSetup);
  return (
    <div className={page.columns}>
      {setup.isOpen && (
        <SidePanel isOpen closeLabel="Show the scores" onClose={setup.toggle}>
          <SetupPanel key={mode} mode={mode} />
        </SidePanel>
      )}
      <div className={page.column}>
        <ScoringToolbar
          count={items.length}
          showsSetup={setup.isOpen}
          onToggleSetup={setup.toggle}
          makeSheet={() => toSheet(items, forExport(columns), context)}
        />
        <div className={page.framed}>
          <CatGrid
            label="Scores"
            items={items}
            columns={columns}
            context={context}
            sort={sort}
            onSort={(rules) => useViewStore.setState({ scoreSort: rules })}
            rowHeight={context.smallRows ? SMALL_ROW_HEIGHT : ROW_HEIGHT}
            emptyText="No cats to score. Check the rooms and filter in Setup."
          />
        </div>
      </div>
    </div>
  );
}
