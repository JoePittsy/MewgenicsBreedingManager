import { showArea, showPage, useViewStore } from '../../state/viewStore';
import { AREAS, findArea } from './areas';
import { DataButton } from './DataButton';
import { SaveStatus } from './SaveStatus';
import styles from './TopBar.module.css';

/** The way to every part of the site, and how current the save on screen is. */
export function TopBar() {
  const current = findArea(useViewStore((state) => state.page));
  return (
    <header className={styles.bar}>
      <span className={styles.brand}>
        <img src="./icon-192.png" alt="" />
        Mewgenics manager
      </span>
      <nav className={styles.areas} aria-label="Main">
        {AREAS.map((area) => (
          <button key={area.name} type="button" aria-current={area === current} onClick={() => showArea(area.start)}>
            {area.name}
          </button>
        ))}
      </nav>
      <div className={styles.save}>
        <SaveStatus />
        <DataButton />
      </div>
    </header>
  );
}

/** The pages within the current area. */
export function SubTabs() {
  const page = useViewStore((state) => state.page);
  const area = findArea(page);
  if (!area) return null;
  return (
    <nav className={styles.pages} aria-label={area.name}>
      {area.pages.map(
        ([id, name]) =>
          name !== null && (
            <button key={id} type="button" aria-current={id === page} onClick={() => showPage(id)}>
              {name}
            </button>
          ),
      )}
    </nav>
  );
}
