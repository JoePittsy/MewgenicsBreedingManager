import { useState } from 'react';
import { downloadBackup, restoreBackup } from '../../state/backupActions';
import { Button } from '../shared/Button';
import { FilePicker } from '../shared/FilePicker';
import { Dialog } from './Dialog';

/** Pins, marks, tags and scoring live in this browser only, so this is how they are kept safe or moved. */
export function DataDialog({ onClose }: { onClose(): void }) {
  const [message, setMessage] = useState('');
  const restore = (file: File) => {
    restoreBackup(file).then(
      () => setMessage(`Added ${file.name}`),
      () => setMessage(`${file.name} is not a backup or a desktop settings file`),
    );
  };
  return (
    <Dialog
      title="Your data"
      onClose={onClose}
      actions={
        <>
          <FilePicker label="Add from a file" accept=".json" onPick={restore} />
          <Button look="primary" onClick={() => void downloadBackup()}>
            Download backup
          </Button>
        </>
      }
    >
      <p>Pins, marks, tags and scoring are saved in this browser only.</p>
      <p>
        From the desktop app? Add settings.json from %APPDATA%\MewgenicsBreedingManager.
      </p>
      <p role="status">{message}</p>
    </Dialog>
  );
}
