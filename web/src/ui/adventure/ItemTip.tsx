import type { Item } from '../../core/adventure/belongings';
import { findWikiItem } from '../../core/gameData/items';
import { findItemSet } from '../../core/gameData/itemSets';
import { ItemFacts } from './ItemFacts';
import { ItemPicture } from './ItemPicture';
import styles from './ItemTip.module.css';

/** What the wiki has on an item, and what its sets give. The game's own text stands in where the wiki has none. */
export function ItemTip({ id, name, effect, sets = [] }: Item) {
  const item = findWikiItem(id);
  return (
    <span className={styles.tip}>
      <ItemPicture id={id} />
      <span className={styles.facts}>
        <strong>{name}</strong>
        {item?.slot && <span className={styles.quiet}>{item.slot}</span>}
        <ItemFacts text={item?.text || effect} />
        {sets.map(findItemSet).map((set) => {
          return (
            set && (
              <span key={set.name} className={styles.set}>
                <b>{set.name} set</b>
                <ItemFacts text={set.effect} />
              </span>
            )
          );
        })}
        {item && <span className={styles.quiet}>Mewgenics wiki</span>}
      </span>
    </span>
  );
}
