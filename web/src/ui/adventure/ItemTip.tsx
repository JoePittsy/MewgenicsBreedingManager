import type { Item } from '../../core/adventure/belongings';
import { findWikiItem } from '../../core/gameData/items';
import { ItemPicture } from './ItemPicture';
import styles from './ItemTip.module.css';

/** What the wiki has on an item. The game's own text stands in where it has none. */
export function ItemTip({ id, name, effect }: Item) {
  const item = findWikiItem(id);
  return (
    <span className={styles.tip}>
      <ItemPicture id={id} />
      <span className={styles.facts}>
        <strong>{name}</strong>
        {item?.slot && <span className={styles.quiet}>{item.slot}</span>}
        <span className={styles.text}>{item?.text || effect}</span>
        {item && <span className={styles.quiet}>Mewgenics wiki</span>}
      </span>
    </span>
  );
}
