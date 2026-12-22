import { useState } from 'react';
import { Button } from './Button';

const CONFIRM_MS = 2_000;

interface CopyButtonProps {
  label: string;
  /** What to put on the clipboard. */
  text: string;
  look?: 'primary' | 'plain';
}

export function CopyButton({ label, text, look }: CopyButtonProps) {
  const [isCopied, setIsCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), CONFIRM_MS);
  };
  return (
    <Button look={look} onClick={() => void copy()}>
      {isCopied ? 'Copied' : label}
    </Button>
  );
}
