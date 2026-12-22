import type { Action, Recommendation } from '../../core/recommendations/recommend';
import type { GridColumn } from '../table/column';
import { NAME_COLUMN, ROOM_COLUMN, STAT_COLUMNS, TOTAL_COLUMN } from '../table/columns';
import type { Row, RowContext } from '../table/row';

type RecommendationColumn = GridColumn<Row & Recommendation, RowContext>;

const CLASS: RecommendationColumn = { id: 'fit', name: 'Class', width: 110, sortValue: ({ fit }) => fit?.info.name ?? null };
const WHY: RecommendationColumn = { id: 'why', name: 'Why', width: 330, phonePlace: 'note', isLong: true, sortValue: ({ why }) => why };

export function recommendationColumns(action: Action): RecommendationColumn[] {
  const classes = action === 'adventure' ? [CLASS] : [];
  return [NAME_COLUMN, ...STAT_COLUMNS, TOTAL_COLUMN, ...classes, WHY, ROOM_COLUMN];
}
