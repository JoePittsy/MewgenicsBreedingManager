import type { ReactNode } from 'react';
import type { Cat } from '../../core/model/cat';
import { selectCats } from '../../state/viewStore';
import { CatFace } from '../shared/CatFace';
import styles from './Task.module.css';

const MOST_FACES = 4;

interface TaskProps {
  title: string;
  children?: ReactNode;
  /** A few of the cats it is about. */
  cats?: readonly Cat[];
  /** Goes to where it is done. Leave out while that is still being worked out. */
  onOpen?(): void;
}

/** As if cut out by hand, with the same thick outline as the cats. */
function Arrow() {
  return (
    <svg className={styles.arrow} viewBox="0 0 34 30" aria-hidden>
      <path d="M3 10.6 17.2 9.4 16 2.6 31 15.4 17.4 27.2 17.8 20.4 4.2 21z" />
    </svg>
  );
}

/** One thing worth doing. All of it leads to where that is done, apart from the faces, which open their cat. */
export function Task({ title, children, cats = [], onOpen }: TaskProps) {
  return (
    <li className={styles.task}>
      <div>
        <h3>
          {onOpen ? (
            <button type="button" className={styles.open} onClick={onOpen}>
              {title}
            </button>
          ) : (
            title
          )}
        </h3>
        {children && <p>{children}</p>}
        {cats.length > 0 && (
          <div className={styles.faces}>
            {cats.slice(0, MOST_FACES).map((cat) => (
              <button key={cat.key} type="button" title={cat.name} aria-label={cat.name} onClick={() => selectCats([cat.key])}>
                <CatFace cat={cat} size={46} />
              </button>
            ))}
          </div>
        )}
      </div>
      {onOpen && <Arrow />}
    </li>
  );
}
