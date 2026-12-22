import { useEffect, useRef, useState } from 'react';
import { downloadBackup, restoreBackup } from '../../state/backupActions';
import { Button } from '../shared/Button';
import { FilePicker } from '../shared/FilePicker';
import styles from './DataDialog.module.css';

/** Pins, marks and tags live in this browser only, so this is how they are kept safe or moved. */
export function DataDialog({ onClose }: { onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState('');
  useEffect(() => dialog.current?.showModal(), []);

  const restore = (file: File) => {
    restoreBackup(file).then(
      () => setMessage(`Added everything from ${file.name}.`),
      () => setMessage(`${file.name} is not a backup or a desktop settings file.`),
    );
  };
  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose}>
      <h2>Your data</h2>
      <p>Your pins, marks and tags are kept in this browser. Download a backup to keep them safe or move them.</p>
      <div className={styles.buttons}>
        <Button icon="data" onClick={() => void downloadBackup()}>
          Download backup
        </Button>
        <FilePicker label="Add from a file" accept=".json" icon="folder" onPick={restore} />
      </div>
      <p className={styles.quiet}>
        Coming from the desktop app? Add its settings.json to bring your tag names and colours over. It is in
        %APPDATA%\MewgenicsBreedingManager.
      </p>
      <p role="status">{message}</p>
      <Button onClick={() => dialog.current?.close()}>Close</Button>
    </dialog>
  );
}
