import { useState } from 'react';
import styles from './Abilities.module.css';

const PICTURES = 'https://mewgenics.wiki.gg/images/';

/** An ability as the game draws it. Comes straight from the wiki, so there is none without a connection. */
export function AbilityPicture({ file }: { file: string | undefined }) {
  const [hasFailed, setHasFailed] = useState(false);
  if (!file || hasFailed) return null;
  return (
    <img
      className={styles.picture}
      src={PICTURES + encodeURIComponent(file)}
      alt=""
      onError={() => setHasFailed(true)}
    />
  );
}
