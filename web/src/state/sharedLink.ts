import { openLink, report } from './saveActions';

/** The first is for links that we give out. Android uses the others, as `manifest.webmanifest` asks it to. */
const NAMES = ['save', 'url', 'text'];

/** Opens a save whose link was shared with the site, which puts it in the address. */
function openSharedLink(): void {
  const address = new URLSearchParams(`${location.hash.slice(1)}&${location.search.slice(1)}`);
  const shared = NAMES.flatMap((name) => address.getAll(name)).join(' ');
  if (!shared) return;
  history.replaceState(history.state, '', location.pathname); // So that a reload doesn't open it again.
  openLink(shared).catch(report);
}

/** Opens what the site was started with, and anything shared with it later. */
export function followSharedLinks(): void {
  openSharedLink();
  addEventListener('hashchange', openSharedLink);
}
