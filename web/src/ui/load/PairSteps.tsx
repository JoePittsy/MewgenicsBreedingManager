import { type FormEvent, useState } from 'react';
import { pairWithPin } from '../../state/pairedPc';
import { Button, LinkButton } from '../shared/Button';
import inputs from '../shared/Input.module.css';
import styles from './Steps.module.css';

const MOD = 'https://github.com/JoePittsy/MewgenicsBreedingManager/releases?q=live+sync';
/** Six digits and the space that the game shows between them. */
const MAX_LENGTH = 7;

function PinForm() {
  const [pin, setPin] = useState('');
  const [isPairing, setIsPairing] = useState(false);
  const [problem, setProblem] = useState('');
  const pair = async (event: FormEvent) => {
    event.preventDefault();
    setIsPairing(true);
    setProblem('');
    try {
      await pairWithPin(pin);
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsPairing(false);
  };
  return (
    <form className={styles.tryout} onSubmit={(event) => void pair(event)}>
      <div className={styles.pin}>
        <input
          className={inputs.input}
          aria-label="PIN"
          placeholder="PIN"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={MAX_LENGTH}
          value={pin}
          onChange={({ target }) => setPin(target.value)}
        />
        <Button type="submit" disabled={isPairing || !pin}>
          {isPairing ? 'Pairing…' : 'Pair'}
        </Button>
      </div>
      {problem && (
        <p role="alert" data-tone="bad">
          {problem}
        </p>
      )}
    </form>
  );
}

/** The best way to use the site: a mod for the game, which every device can follow. */
export function PairSteps() {
  return (
    <>
      <p>Updates as you play, on your phone too. Can also move cats for you.</p>
      <ol className={styles.steps}>
        <li>
          <LinkButton href={MOD} look="primary">Get the mod for your PC</LinkButton>
        </li>
        <li>Press F9 in the game</li>
        <li>
          <PinForm />
        </li>
      </ol>
    </>
  );
}
