import { create } from 'zustand';
import type { PairOrder } from '../core/breeding/findPairs';
import type { SortRule } from '../core/cats/sorting';
import { isPhone } from './screen';
import { selectCats, useViewStore } from './viewStore';

/** `couples` lists the cats that are in love. */
export type PairView = PairOrder | 'couples';

/** What the Breeding pairs page is showing. */
interface PairsState {
  view: PairView;
  /** Only show pairs with this cat. */
  focusKey: number | null;
  search: string;
  /** Highest risk to show, from 0 to 1. */
  maxRisk: number;
  /** Leave out cats that love a cat other than their partner. */
  hidesTaken: boolean;
  /** Columns to sort by instead, if the player clicked their headings. */
  sort: readonly SortRule[];
}

export const usePairsStore = create<PairsState>(() => ({
  view: 'best',
  focusKey: null,
  search: '',
  maxRisk: 1,
  hidesTaken: false,
  sort: [],
}));

/** Opens the Breeding pairs page with every partner for one cat. */
export function findPartners(key: number): void {
  usePairsStore.setState(({ view }) => ({ focusKey: key, search: '', sort: [], view: view === 'couples' ? 'best' : view }));
  useViewStore.setState({ page: 'pairs' });
  selectCats(isPhone() ? [] : [key]); // Details would cover the pairs on a phone.
}
