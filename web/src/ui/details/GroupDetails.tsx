import type { Cat } from '../../core/model/cat';
import { selectCats } from '../../state/viewStore';
import { MarkMenu } from '../marks/MarkMenu';
import { CatFace } from '../shared/CatFace';
import styles from './Details.module.css';

/** With hundreds selected, showing all of their faces says no more than showing some. */
const MOST_FACES = 48;

/** What can be done with several cats at once. */
export function GroupDetails({ cats }: { cats: readonly Cat[] }) {
  return (
    <>
      <h2>{cats.length} cats selected</h2>
      <div className={styles.actions}>
        <MarkMenu cats={cats} />
      </div>
      <p className={styles.quiet}>Select two cats to see what their kittens would be like.</p>
      <div className={styles.faces}>
        {cats.slice(0, MOST_FACES).map((cat) => (
          <button key={cat.key} type="button" title={cat.name} aria-label={cat.name} onClick={() => selectCats([cat.key])}>
            <CatFace cat={cat} size={48} />
          </button>
        ))}
      </div>
    </>
  );
}
