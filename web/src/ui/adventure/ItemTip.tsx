import { useState } from 'react';
import type { Item } from '../../core/adventure/belongings';
import { findWikiItem, pictureAddress } from '../../core/gameData/items';
import styles from './ItemList.module.css';

/** Comes straight from the wiki, so it needs a connection. */
function ItemPicture({ file }: { file: string }) {
  const [hasFailed, setHasFailed] = useState(false);
  if (hasFailed) return null;
  return (
    <span className={styles.picture}>
      <img src={pictureAddress(file)} alt="" onError={() => setHasFailed(true)} />
    </span>
  );
}

/** What the wiki has on an item. The game's own text stands in where it has none. */
export function ItemTip({ id, name, effect }: Item) {
  const { kind, text, picture } = findWikiItem(id) ?? {};
  return (
    <span className={styles.tip}>
      {picture && <ItemPicture file={picture} />}
      <span className={styles.facts}>
        <strong>{name}</strong>
        {kind && <span className={styles.quiet}>{kind}</span>}
        <span className={styles.text}>{text || effect}</span>
        {kind && <span className={styles.quiet}>Mewgenics wiki</span>}
      </span>
    </span>
  );
}
