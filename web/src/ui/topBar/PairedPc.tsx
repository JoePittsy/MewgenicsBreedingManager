import { followPairedPc, unpair } from '../../state/pairedPc';
import { useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { ConfirmButton } from '../shared/ConfirmButton';
import styles from './SaveStatus.module.css';

/** The PC that this device is paired with. */
export function PairedPc() {
  const isFollowing = useSaveStore((state) => state.isFromPc);
  return (
    <>
      <h3>Paired with your PC</h3>
      <div className={styles.buttons}>
        {!isFollowing && <Button onClick={followPairedPc}>Follow it</Button>}
        <ConfirmButton label="Unpair" confirmLabel="Unpair this device?" onConfirm={unpair} />
      </div>
    </>
  );
}
