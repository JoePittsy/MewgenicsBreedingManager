import { type ReactNode, useState } from 'react';
import { findWikiItem, pictureAddress } from '../../core/gameData/items';
import styles from './ItemPicture.module.css';
import { RarityShape } from './RarityShape';
import { SetFrame } from './SetFrame';

interface ItemPictureProps {
  id: string;
  /** For where its name is not beside it. */
  alt?: string;
  /** Shown if there is no picture, or no connection: it comes straight from the wiki. */
  fallback?: ReactNode;
  /** For a piece of a set that gives its bonus. */
  isFramed?: boolean;
}

/** An item on a piece of paper, with its rarity behind it, as in the game. */
export function ItemPicture({ id, alt = '', fallback, isFramed }: ItemPictureProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const { picture, rarity } = findWikiItem(id) ?? {};
  const isMissing = !picture || hasFailed;
  if (isMissing && (fallback || !rarity)) return fallback;
  return (
    <span className={styles.picture}>
      {rarity && <RarityShape rarity={rarity} />}
      {!isMissing && <img src={pictureAddress(picture)} alt={alt} onError={() => setHasFailed(true)} />}
      {isFramed && <SetFrame />}
    </span>
  );
}
