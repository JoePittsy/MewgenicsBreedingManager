import { isPhone } from './screen';
import { type Page, useViewStore } from './viewStore';

/** What an entry in the browser's history holds besides the page, which is in its address. */
interface Entry {
  selected: readonly number[];
  /** How many steps back the selected cats were not open yet. */
  depth: number;
}

const NOTHING: Entry = { selected: [], depth: 0 };

const currentEntry = () => (history.state as Entry | null) ?? NOTHING;

/**
 * On a phone, a cat's details cover the page. Going back should close them, so each cat that is opened becomes a step
 * in the history, and closing the details goes back past all of those steps.
 */
function recordSelection(selected: readonly number[]): void {
  const { selected: recorded, depth } = currentEntry();
  if (selected.join() === recorded.join()) return;
  if (selected.length > 0) history.pushState({ selected, depth: depth + 1 } satisfies Entry, '');
  else if (depth > 0) history.go(-depth);
  else history.replaceState(NOTHING, '');
}

/**
 * Keeps the page in the address, so that the browser's back button works and a page can be bookmarked.
 * `pages` holds every page there is.
 */
export function followAddress(pages: readonly Page[]): void {
  // Without a page in it, an address means the first one. Nothing is added to the history for that.
  const pageInAddress = () => pages.find((page) => location.hash === `#${page}`) ?? 'today';
  const follow = () => {
    const page = pageInAddress();
    if (!isPhone()) return useViewStore.setState({ page });
    const { selected } = currentEntry();
    useViewStore.setState({ page, selected: new Set(selected), lastClicked: selected[0] ?? null });
  };
  history.replaceState(NOTHING, ''); // A reload keeps the old state, but no cat is open yet.
  follow();
  useViewStore.subscribe(({ page, selected }) => {
    const keys = [...selected];
    if (page !== pageInAddress()) history.pushState({ selected: keys, depth: 0 } satisfies Entry, '', `#${page}`);
    else if (isPhone()) recordSelection(keys);
  });
  addEventListener('popstate', follow);
}
