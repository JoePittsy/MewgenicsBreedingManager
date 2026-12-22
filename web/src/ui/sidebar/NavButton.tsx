import { Swatch } from '../shared/Swatch';
import styles from './Sidebar.module.css';

interface NavButtonProps {
  name: string;
  count?: number;
  /** Colour of the tag that this button stands for. */
  color?: string;
  isCurrent: boolean;
  onClick(): void;
}

export function NavButton({ name, count, color, isCurrent, onClick }: NavButtonProps) {
  return (
    <button type="button" className={styles.button} aria-pressed={isCurrent} onClick={onClick}>
      {color && <Swatch color={color} />}
      <span className={styles.name}>{name}</span>
      <span className={styles.count}>{count}</span>
    </button>
  );
}
