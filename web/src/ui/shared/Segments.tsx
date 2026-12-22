import type { ReactNode } from 'react';
import styles from './Segments.module.css';

interface SegmentsProps<T extends string> {
  /** What is being chosen, for screen readers. */
  label: string;
  options: readonly { id: T; name: ReactNode; hint?: string }[];
  value: T;
  onChange(value: T): void;
}

/** A row of joined buttons, for a choice between a few things that all fit on screen. */
export function Segments<T extends string>({ label, options, value, onChange }: SegmentsProps<T>) {
  return (
    <div className={styles.segments} role="group" aria-label={label}>
      {options.map(({ id, name, hint }) => (
        <button
          key={id}
          type="button"
          title={hint}
          aria-pressed={id === value}
          onClick={({ currentTarget }) => {
            currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            onChange(id);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
