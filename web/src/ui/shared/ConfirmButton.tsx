import { useState } from 'react';
import { Button } from './Button';

interface ConfirmButtonProps {
  label: string;
  /** What the button says after the first click. */
  confirmLabel: string;
  disabled?: boolean;
  onConfirm(): void;
}

/** For things that cannot be undone. The first click asks, and the second one does it. */
export function ConfirmButton({ label, confirmLabel, disabled, onConfirm }: ConfirmButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const click = () => {
    if (isAsking) onConfirm();
    setIsAsking(!isAsking);
  };
  return (
    <Button look={isAsking ? 'danger' : 'plain'} disabled={disabled} onClick={click} onBlur={() => setIsAsking(false)}>
      {isAsking ? confirmLabel : label}
    </Button>
  );
}
