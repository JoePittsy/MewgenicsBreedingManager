import { useState } from 'react';
import { openLink } from '../../state/saveActions';
import { Button } from './Button';
import styles from './Steps.module.css';

async function readClipboard(): Promise<string> {
  try {
    return await navigator.clipboard.readText();
  } catch {
    throw new Error('Your browser did not let us paste. Try again, or choose a save file instead.');
  }
}

/** Opens the save whose link the player has copied. */
export function PasteLinkButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [problem, setProblem] = useState('');
  const paste = async () => {
    setIsLoading(true);
    setProblem('');
    try {
      await openLink(await readClipboard());
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsLoading(false);
  };
  return (
    <div className={styles.tryout}>
      <Button look="primary" disabled={isLoading} onClick={() => void paste()}>
        {isLoading ? 'Loading…' : 'Paste link'}
      </Button>
      {problem && (
        <p role="alert" data-tone="bad">
          {problem}
        </p>
      )}
    </div>
  );
}
