import { isInstalled, useIsTouch } from '../../state/screen';

/** Says how to put the site on the home screen, where it opens without the browser around it. */
export function InstallTip() {
  const isTouch = useIsTouch();
  if (!isTouch || isInstalled()) return null;
  if (navigator.userAgent.includes('Android')) {
    return <p data-tone="quiet">For an app icon: browser menu, then Add to Home screen.</p>;
  }
  return <p data-tone="quiet">For an app icon: Share, then Add to Home Screen. Load your save again there.</p>;
}
