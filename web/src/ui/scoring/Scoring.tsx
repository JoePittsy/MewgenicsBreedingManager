import { useMemo } from 'react';
import { sortBy } from '../../core/cats/sorting';
import { useGrader } from '../../state/grader';
import { useScores } from '../../state/scores';
import { useProfile } from '../../state/scoringProfiles';
import { useFocusedCat } from '../../state/selectedCats';
import { useSettingsStore } from '../../state/settingsStore';
import { useViewStore } from '../../state/viewStore';
import { DetailsPanel } from '../details/DetailsPanel';
import page from '../shared/Page.module.css';
import { CatGrid } from '../table/CatGrid';
import { toSheet } from '../table/toSheet';
import { findPeaks, type ScoreContext } from './points';
import { listColumns, SCORE_COLUMN } from './scoreColumns';
import { ScoreReasons } from './ScoreReasons';
import { ScoringToolbar } from './ScoringToolbar';
import { SetupPanel } from './setup/SetupPanel';

function useScoreTable() {
  const scores = useScores();
  const profile = useProfile();
  const grader = useGrader();
  const view = useSettingsStore((state) => state.scoreView);
  const sort = useViewStore((state) => state.scoreSort);
  const { lowScore } = profile.simple;
  const context = useMemo((): ScoreContext => {
    const totals = scores.map(({ total }) => total).sort((a, b) => a - b);
    return { view, peaks: findPeaks(scores), totals, lowScore, grader };
  }, [scores, view, lowScore, grader]);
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
  const focused = useFocusedCat();
  const focusedScore = items.find(({ cat }) => cat === focused);
  const { mode, showsSetup } = context.view;
  return (
    <>
      <ScoringToolbar count={items.length} makeSheet={() => toSheet(items, columns, context)} />
      <div className={page.columns}>
        {showsSetup && <SetupPanel key={mode} mode={mode} />}
        <CatGrid
          label="Scores"
          items={items}
          columns={columns}
          context={context}
          sort={sort}
          onSort={(rules) => useViewStore.setState({ scoreSort: rules })}
          emptyText="No cats to score. Check the rooms and the filter in the setup."
        />
      </div>
      <DetailsPanel>{focusedScore && <ScoreReasons score={focusedScore} />}</DetailsPanel>
    </>
  );
}
