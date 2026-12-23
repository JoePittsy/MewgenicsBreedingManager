import type { Item } from '../../core/adventure/belongings';
import traitStyles from '../details/Traits.module.css';
import { WithTip } from '../shared/Tip';
import styles from './ItemList.module.css';
import { ItemTip } from './ItemTip';

/** A titled list of items, with a picture and more about each. Shows nothing when there are none. */
export function ItemList({ title, items }: { title: string; items: readonly Item[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={`${traitStyles.traits} ${styles.items}`}>
        {items.map((item) => (
          <li key={item.name}>
            <WithTip tip={<ItemTip {...item} />}>
              <b>{item.name}</b> {item.effect}
            </WithTip>
          </li>
        ))}
      </ul>
    </section>
  );
}
