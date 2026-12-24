import { followPairedPc, unpair, usePairedPc } from '../../state/pairedPc';
import { useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { ConfirmButton } from '../shared/ConfirmButton';
import { PairSteps } from '../shared/PairSteps';
import styles from './SaveStatus.module.css';

/** The PC that this device is paired with, or how to pair it. */
export function PairedPc() {
  const isPaired = usePairedPc((state) => state.pc !== null);
  const isFollowing = useSaveStore((state) => state.isFromPc);
  if (!isPaired) {
    return (
      <>
        <h3>Pair with the game</h3>
        <PairSteps />
      </>
    );
  }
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
