import type { Recommendation } from '../../core/recommendations/recommend';
import type { GridColumn } from '../table/column';
import { NAME_COLUMN, ROOM_COLUMN, STAT_COLUMNS, TOTAL_COLUMN } from '../table/columns';
import type { Row, RowContext } from '../table/row';

type RecommendationColumn = GridColumn<Row & Recommendation, RowContext>;

const WHY: RecommendationColumn = { id: 'why', name: 'Why', width: 330, phonePlace: 'note', isLong: true, sortValue: ({ why }) => why };

export const RECOMMENDATION_COLUMNS: readonly RecommendationColumn[] = [NAME_COLUMN, ...STAT_COLUMNS, TOTAL_COLUMN, WHY, ROOM_COLUMN];
