import styles from './Select.module.css';

interface SelectProps<T extends string> {
  label: string;
  /** What to call each option. */
  options: Readonly<Record<T, string>>;
  value: T;
  onChange(value: T): void;
  /** Keep the label for screen readers only. */
  hidesLabel?: boolean;
  /** For a long list, where most are left as they are. */
  isQuiet?: boolean;
}

export function Select<T extends string>({ label, options, value, onChange, hidesLabel, isQuiet }: SelectProps<T>) {
  const select = (
    <select
      className={styles.select}
      aria-label={label}
      data-quiet={isQuiet || undefined}
      value={value}
      onChange={({ target }) => onChange(target.value as T)}
    >
      {(Object.entries(options) as [T, string][]).map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
  if (hidesLabel) return select;
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {select}
    </label>
  );
}
