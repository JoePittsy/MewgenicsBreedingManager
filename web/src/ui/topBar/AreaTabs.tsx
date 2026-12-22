import { showArea, useViewStore } from '../../state/viewStore';
import { AreaIcon } from './AreaIcon';
import styles from './AreaTabs.module.css';
import { AREAS, findArea } from './areas';

/** The way to every part of the site: in the top bar, or along the bottom of a phone, where a thumb can reach it. */
export function AreaTabs() {
  const current = findArea(useViewStore((state) => state.page));
  return (
    <nav className={styles.areas} aria-label="Main">
      {AREAS.map((area) => (
        <button key={area.name} type="button" aria-current={area === current} onClick={() => showArea(area.start)}>
          <AreaIcon name={area.icon} />
          {area.name}
        </button>
      ))}
    </nav>
  );
}
