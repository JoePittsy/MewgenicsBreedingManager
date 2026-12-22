import { create } from 'zustand';
import type { CatFilter } from '../core/cats/filters';
import type { SortRule } from '../core/cats/sorting';

export type Page =
  | 'roster'
  | 'recommendations'
  | 'pairs'
  | 'familyTree'
  | 'furniture'
  | 'scoring'
  | 'mutationPlanner'
  | 'roomOptimizer'
  | 'perfectPlanner';

/** What the player is looking at right now. Starts afresh on each visit. */
interface ViewState {
  page: Page;
  filter: CatFilter;
  /** Only show cats with this tag. */
  tagId: string | null;
  pinnedOnly: boolean;
  search: string;
  sort: readonly SortRule[];
  /** The order of the cats on the scoring page. */
  scoreSort: readonly SortRule[];
  /** Keys of the selected cats. */
  selected: ReadonlySet<number>;
  /** The cat clicked last, which arrow keys and Shift-clicks start from. */
  lastClicked: number | null;
}

const NOTHING: ReadonlySet<number> = new Set();

export const useViewStore = create<ViewState>(() => ({
  page: 'roster',
  filter: 'alive',
  tagId: null,
  pinnedOnly: false,
  search: '',
  sort: [{ column: 'name', descending: false }],
  scoreSort: [{ column: 'score', descending: true }],
  selected: NOTHING,
  lastClicked: null,
}));

const { setState } = useViewStore;

export function showFilter(filter: CatFilter): void {
  setState({ page: 'roster', filter });
}

export function clearSelection(): void {
  setState({ selected: NOTHING, lastClicked: null });
}

export function selectCats(keys: readonly number[]): void {
  setState({ selected: new Set(keys), lastClicked: keys[0] ?? null });
}

export function showPage(page: Page): void {
  setState({ page });
}

export function showFamilyTree(key: number): void {
  showPage('familyTree');
  selectCats([key]);
}

/** Shows cats in the full list of living cats, whatever was being looked at before. */
export function showInRoster(keys: readonly number[]): void {
  setState({ page: 'roster', filter: 'alive', tagId: null, pinnedOnly: false, search: '' });
  selectCats(keys);
}
