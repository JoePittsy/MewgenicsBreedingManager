import { type ReactNode, useState } from 'react';
import { findWikiItem, pictureAddress } from '../../core/gameData/items';
import styles from './ItemPicture.module.css';

interface ItemPictureProps {
  id: string;
  /** For where its name is not beside it. */
  alt?: string;
  /** Shown if there is no picture, or no connection: it comes straight from the wiki. */
  fallback?: ReactNode;
}

export function ItemPicture({ id, alt = '', fallback }: ItemPictureProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const file = findWikiItem(id)?.picture;
  if (!file || hasFailed) return fallback;
  return (
    <span className={styles.picture}>
      <img src={pictureAddress(file)} alt={alt} onError={() => setHasFailed(true)} />
    </span>
  );
}
