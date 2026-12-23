import type { ReactNode } from 'react';
import type { Cat } from '../../core/model/cat';
import { selectCats } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { CatFace } from '../shared/CatFace';
import styles from './Task.module.css';

const MOST_FACES = 4;

interface TaskProps {
  title: string;
  children?: ReactNode;
  /** A few of the cats it is about. */
  cats?: readonly Cat[];
  /** Where to go to do it. Leave out while that is still being worked out. */
  action?: { name: string; isMain?: boolean; onClick(): void };
}

/** One thing worth doing, with the way to it. */
export function Task({ title, children, cats = [], action }: TaskProps) {
  return (
    <li className={styles.task}>
      <div>
        <h3>{title}</h3>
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
      {action && (
        <Button look={action.isMain ? 'primary' : 'plain'} onClick={action.onClick}>
          {action.name}
        </Button>
      )}
    </li>
  );
}
