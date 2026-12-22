import { isInstalled, useIsTouch } from '../../state/screen';

/** Says how to put the site on the home screen, where it opens without the browser around it. */
export function InstallTip() {
  const isTouch = useIsTouch();
  if (!isTouch || isInstalled()) return null;
  if (navigator.userAgent.includes('Android')) {
    return <p data-tone="quiet">To use this like an app, open your browser&apos;s menu and choose Add to Home screen.</p>;
  }
  return (
    <p data-tone="quiet">
      To use this like an app, open your browser&apos;s Share menu and choose Add to Home Screen. Load your save once more
      there, as the app keeps its own copy.
    </p>
  );
}
