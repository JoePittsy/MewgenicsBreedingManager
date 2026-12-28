import type { GoalPair } from '../../core/planning/goalPairs';
import type { Wishes } from '../../core/planning/goals';
import { describeTraitKey } from '../../core/scoring/catTraits';
import { CAT_COLUMNS, CHANCE_COLUMNS, KITTEN_TOTAL_COLUMN, type PairContext } from '../pairs/pairColumns';
import { percent } from '../shared/format';
import type { GridColumn } from '../table/column';

export interface GoalPairContext extends PairContext {
  wishes: Wishes;
}

type GoalPairColumn = GridColumn<GoalPair, GoalPairContext>;

/** The chance that a kitten has each trait that is wanted, or not wanted, by what matters most. */
function listOdds({ odds }: GoalPair, { wishes }: GoalPairContext, sign: 1 | -1): string {
  return [...odds]
    .filter(([key]) => (wishes[key] ?? 0) * sign > 0)
    .sort((x, y) => Math.abs(wishes[y[0]] ?? 0) - Math.abs(wishes[x[0]] ?? 0) || y[1] - x[1])
    .map(([key, chance]) => `${describeTraitKey(key).name} ${percent(chance)}`)
    .join(', ');
}

function sumOdds({ odds }: GoalPair, { wishes }: GoalPairContext, sign: 1 | -1): number {
  return [...odds].reduce((sum, [key, chance]) => sum + Math.max(0, (wishes[key] ?? 0) * sign) * chance, 0);
}

function oddsColumn(id: string, name: string, sign: 1 | -1): GoalPairColumn {
  return {
    id,
    name,
    width: 148,
    phonePlace: 'note',
    isLong: true,
    startDescending: true,
    sortValue: (pair, context) => sumOdds(pair, context, sign),
    text: (pair, context) => listOdds(pair, context, sign),
    tone: () => (sign > 0 ? 'good' : 'bad'),
  };
}

const WANTED = oddsColumn('wanted', 'Wanted', 1);
const UNWANTED = oddsColumn('unwanted', 'Unwanted', -1);

/** Leaves out the traits that nothing was picked for. */
export function goalPairColumns(wishes: Wishes): GoalPairColumn[] {
  const strengths = Object.values(wishes);
  return [
    ...CAT_COLUMNS,
    ...(strengths.some((strength) => strength > 0) ? [WANTED] : []),
    ...(strengths.some((strength) => strength < 0) ? [UNWANTED] : []),
    KITTEN_TOTAL_COLUMN,
    ...CHANCE_COLUMNS,
  ];
}
