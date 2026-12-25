import { useIsPhone } from '../../state/screen';
import { showPage, useViewStore } from '../../state/viewStore';
import { findArea } from './areas';
import { AreaTabs } from './AreaTabs';
import { DataButton } from './DataButton';
import { SaveStatus } from './SaveStatus';
import styles from './TopBar.module.css';

/** The way to every part of the site, and how current the save on screen is. */
export function TopBar() {
  const isPhone = useIsPhone();
  return (
    <header className={styles.bar}>
      <span className={styles.brand}>
        <img src="./icon-192.png" alt="" />
        {!isPhone && <span>Mewgenics Manager</span>}
      </span>
      {!isPhone && <AreaTabs />}
      <div className={styles.save}>
        <SaveStatus />
        {!isPhone && <DataButton />}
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
