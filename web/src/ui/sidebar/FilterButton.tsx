import styles from './Sidebar.module.css';

interface FilterButtonProps {
  name: string;
  count?: number;
  color?: string;
  isSelected: boolean;
  onSelect(): void;
}

export function FilterButton({ name, count, color, isSelected, onSelect }: FilterButtonProps) {
  return (
    <button type="button" className={styles.filter} aria-pressed={isSelected} onClick={onSelect}>
      {color && <span className={styles.swatch} style={{ background: color }} />}
      <span className={styles.name}>{name}</span>
      <span className={styles.count}>{count}</span>
    </button>
  );
}
