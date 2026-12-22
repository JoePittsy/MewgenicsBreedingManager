import { useMemo } from 'react';
import { sortBy } from '../../core/cats/sorting';
import { useScores } from '../../state/scores';
import { useProfile } from '../../state/scoringProfiles';
import { useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import page from '../shared/Page.module.css';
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
  const columns = useMemo(() => listColumns(profile, context), [profile, context]);
  const items = useMemo(() => {
    const byId = new Map(columns.map((column) => [column.id, column]));
    // Settles ties, and stands in for a column that is no longer shown.
    const rules = [...sort, { column: SCORE_COLUMN, descending: true }];
    return sortBy(scores, rules, (score, id) => byId.get(id)?.sortValue(score, context) ?? null);
  }, [scores, sort, columns, context]);
  return { items, columns, context, sort };
}

/** Ranks the cats in the house by what matters to the player. */
export function Scoring() {
  const { items, columns, context, sort } = useScoreTable();
  const { mode, showsSetup } = context.view;
  return (
    <div className={page.columns}>
      {showsSetup && <SetupPanel key={mode} mode={mode} />}
      <div className={page.column}>
        <ScoringToolbar count={items.length} makeSheet={() => toSheet(items, forExport(columns), context)} />
        <div className={page.framed}>
          <CatGrid
            label="Scores"
            items={items}
            columns={columns}
            context={context}
            sort={sort}
            onSort={(rules) => useViewStore.setState({ scoreSort: rules })}
            rowHeight={context.smallRows ? SMALL_ROW_HEIGHT : ROW_HEIGHT}
            emptyText="No cats to score. Check the rooms and the filter in the setup."
          />
        </div>
      </div>
    </div>
  );
}
