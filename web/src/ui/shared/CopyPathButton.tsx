import { useState } from 'react';
import { findSaveFolder } from '../../live/saveFolderPath';
import { Button } from './Button';

const CONFIRM_MS = 2_000;

interface CopyPathButtonProps {
  look?: 'primary' | 'plain';
}

/** Browsers will not open a folder for a web page, so the next best thing is one paste away. */
export function CopyPathButton({ look }: CopyPathButtonProps) {
  const [isCopied, setIsCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(findSaveFolder(navigator.userAgent).path);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), CONFIRM_MS);
  };
  return (
    <Button look={look} icon={isCopied ? 'check' : 'copy'} onClick={() => void copy()}>
      {isCopied ? 'Copied' : 'Copy save folder path'}
    </Button>
  );
}
