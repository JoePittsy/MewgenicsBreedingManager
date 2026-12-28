import { useState } from 'react';
import styles from './NumberField.module.css';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange(value: number): void;
  hint?: string;
  min?: number;
  step?: number;
  /** For a setting that belongs to the one above it. */
  isIndented?: boolean;
  /** Keep the label for screen readers only. */
  hidesLabel?: boolean;
}

/** A labelled number. Changes count as soon as they make sense, so there is nothing to confirm. */
export function NumberField(props: NumberFieldProps) {
  const { label, value, onChange, hint, min, step = 0.5, isIndented, hidesLabel } = props;
  // Holds what is being typed, which may not be a number yet.
  const [draft, setDraft] = useState<string | null>(null);
  const change = (text: string) => {
    setDraft(text);
    const next = Number(text);
    if (text.trim() !== '' && Number.isFinite(next) && next >= (min ?? -Infinity)) onChange(next);
  };
  return (
    <label className={styles.field} data-indented={isIndented || undefined}>
      {!hidesLabel && (
        <span>
          {label}
          {hint && <small>{hint}</small>}
        </span>
      )}
      <input
        type="number"
        aria-label={label}
        min={min}
        step={step}
        value={draft ?? value}
        onChange={({ target }) => change(target.value)}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}
