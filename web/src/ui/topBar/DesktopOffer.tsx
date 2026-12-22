import { answerDesktopOffer, useDesktopOffer } from '../../state/desktopNotes';
import { Button } from '../shared/Button';
import styles from './DesktopOffer.module.css';

/** Offers to bring over what the desktop app kept beside the save. */
export function DesktopOffer() {
  const hasOffer = useDesktopOffer((state) => state.offer !== null);
  if (!hasOffer) return null;
  return (
    <div className={styles.offer}>
      <p>Found pins, tags or breeding marks from the desktop app beside this save.</p>
      <Button onClick={() => answerDesktopOffer(false)}>No thanks</Button>
      <Button look="primary" onClick={() => answerDesktopOffer(true)}>
        Bring them over
      </Button>
    </div>
  );
}
