import styles from './Checkbox.module.css';

interface CheckboxProps {
  label: string;
  isOn: boolean;
  onChange(isOn: boolean): void;
}

export function Checkbox({ label, isOn, onChange }: CheckboxProps) {
  return (
    <label className={styles.checkbox}>
      <input type="checkbox" checked={isOn} onChange={({ target }) => onChange(target.checked)} />
      {label}
    </label>
  );
}
