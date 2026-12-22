import { uploadSource } from '../../live/saveSource';
import { answerDesktopOffer, useDesktopOffer } from '../../state/desktopNotes';
import { connect } from '../../state/saveActions';
import { useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { CopyPathButton } from '../shared/CopyPathButton';
import { FilePicker } from '../shared/FilePicker';
import styles from './Header.module.css';

function DesktopOffer() {
  return (
    <div className={styles.notice}>
      <p>Found pins, tags or breeding marks from the desktop app beside this save.</p>
      <Button look="primary" onClick={() => answerDesktopOffer(true)}>
        Bring them over
      </Button>
      <Button onClick={() => answerDesktopOffer(false)}>No thanks</Button>
    </div>
  );
}

/** Explains how to go live, or offers notes from the desktop app. */
export function NoticeBar() {
  const isLive = useSaveStore((state) => state.connection === 'live');
  const hasOffer = useDesktopOffer((state) => state.offer !== null);
  if (hasOffer) return <DesktopOffer />;
  if (isLive) return null;
  return (
    <div className={styles.notice}>
      <p>To follow your game live, drag your save folder onto this page.</p>
      <CopyPathButton />
      <FilePicker label="Choose save file" accept=".sav" icon="folder" onPick={(file) => connect(uploadSource(file))} />
    </div>
  );
}
