import { type Page, useViewStore } from './viewStore';

/**
 * Keeps the page in the address, so that the browser's back button works and a page can be bookmarked.
 * `pages` holds every page there is.
 */
export function followAddress(pages: readonly Page[]): void {
  // Without a page in it, an address means the first one. Nothing is added to the history for that.
  const pageInAddress = () => pages.find((page) => location.hash === `#${page}`) ?? 'today';
  const follow = () => useViewStore.setState({ page: pageInAddress() });
  follow();
  useViewStore.subscribe(({ page }) => {
    if (page !== pageInAddress()) history.pushState(null, '', `#${page}`);
  });
  addEventListener('popstate', follow);
}
