import { useState } from 'react';
import { DataDialog } from '../dialogs/DataDialog';
import { Button } from '../shared/Button';

export function DataButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setIsOpen(true)}>Backup</Button>
      {isOpen && <DataDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}
