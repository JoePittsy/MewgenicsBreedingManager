import { create } from 'zustand';
import type { CatFilter } from '../core/cats/filters';
import type { SortRule } from '../core/cats/sorting';

/** What the player is looking at right now. Starts afresh on each visit. */
interface ViewState {
  filter: CatFilter;
  /** Only show cats with this tag. */
  tagId: string | null;
  pinnedOnly: boolean;
  search: string;
  sort: readonly SortRule[];
  selectedKey: number | null;
}

export const useViewStore = create<ViewState>(() => ({
  filter: 'alive',
  tagId: null,
  pinnedOnly: false,
  search: '',
  sort: [{ column: 'name', descending: false }],
  selectedKey: null,
}));

export function selectCat(key: number | null): void {
  useViewStore.setState({ selectedKey: key });
}

export function clearSelection(): void {
  selectCat(null);
}
