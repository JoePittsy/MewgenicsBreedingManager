import { create } from 'zustand';
import type { GroupId } from '../core/cats/filters';
import type { SortRule } from '../core/cats/sorting';
import type { Action } from '../core/recommendations/recommend';
import type { Mark } from '../storage/notes';

export type Page =
  | 'today'
  | 'adventure'
  | 'roster'
  | 'recommendations'
  | 'pairs'
  | 'familyTree'
  | 'furniture'
  | 'scoring'
  | 'mutationPlanner'
  | 'rooms'
  | 'perfectPlanner';

/** Only shows cats with this mark or tag. */
export type MarkFilter = Mark | `tag:${string}`;

/** What the player is looking at right now. Starts afresh on each visit. */
interface ViewState {
  page: Page;
  /** Which recommendations to list. */
  action: Action;
  group: GroupId;
  /** Only show cats in this room. */
  room: string | null;
  marked: MarkFilter | null;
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
  page: 'today',
  action: 'keep',
  group: 'alive',
  room: null,
  marked: null,
  search: '',
  sort: [
    { column: 'total', descending: true },
    { column: 'name', descending: false },
  ],
  scoreSort: [{ column: 'score', descending: true }],
  selected: NOTHING,
  lastClicked: null,
}));

const { setState } = useViewStore;

export function clearSelection(): void {
  setState({ selected: NOTHING, lastClicked: null });
}

export function selectCats(keys: readonly number[]): void {
  setState({ selected: new Set(keys), lastClicked: keys[0] ?? null });
}

export function showPage(page: Page): void {
  setState({ page });
}

/** Opens another part of the site, and leaves behind the cats that were being looked at. */
export function showArea(start: Page): void {
  setState({ page: start });
  clearSelection();
}

/** Lists the cats that something is recommended for. */
export function showRecommendations(action: Action): void {
  showArea('recommendations');
  setState({ action });
}

export function showFamilyTree(key: number): void {
  showPage('familyTree');
  selectCats([key]);
}

/** Shows cats in the full list of living cats, whatever was being looked at before. */
export function showInRoster(keys: readonly number[]): void {
  setState({ page: 'roster', group: 'alive', room: null, marked: null, search: '' });
  selectCats(keys);
}
