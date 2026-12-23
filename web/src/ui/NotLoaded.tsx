import { Button } from './shared/Button';
import page from './shared/Page.module.css';

/** Takes the place of a page that comes separately, when it can't be fetched. */
export function NotLoaded() {
  return (
    <div className={page.page}>
      <h1>This page didn’t load</h1>
      <p className={page.hint}>There may be a new version of the site, or no connection. Your cats and notes are safe.</p>
      <div>
        <Button look="primary" onClick={() => location.reload()}>
          Reload
        </Button>
      </div>
    </div>
  );
}
