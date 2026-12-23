import type { Item } from '../../core/adventure/belongings';
import { givesBonus, type SetProgress } from '../../core/adventure/setBonuses';
import { WithTip } from '../shared/Tip';
import styles from './ItemIcons.module.css';
import { ItemPicture } from './ItemPicture';
import { ItemTip } from './ItemTip';

interface ItemIconsProps {
  title: string;
  items: readonly Item[];
  /** Sets that whoever wears the items has pieces of. */
  sets?: readonly SetProgress[];
}

/** Titled rows of items as pictures, with more about each on pointing at it. Shows nothing when there are none. */
export function ItemIcons({ title, items, sets = [] }: ItemIconsProps) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className={styles.icons}>
        {items.map((item, i) => (
          <li key={`${i} ${item.id}`}>
            <WithTip tip={<ItemTip {...item} />}>
              <ItemPicture
                id={item.id}
                alt={item.name}
                fallback={<b>{item.name}</b>}
                isFramed={givesBonus(item.id, sets)}
              />
            </WithTip>
          </li>
        ))}
      </ul>
    </section>
  );
}
